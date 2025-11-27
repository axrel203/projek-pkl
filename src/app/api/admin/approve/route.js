// D:\Projek Coding\projek_pkl\src\app\api\admin\approve\route.js
import { NextResponse } from 'next/server';
import { getDb, initDb, withTransaction } from '@/lib/db';
import { requireRole, ROLES } from '@/lib/roles';

export async function GET(req) {
	const { ok } = requireRole(req, [ROLES.ADMIN]);
	if (!ok) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

	await initDb();
	const db = getDb();

	try {
		const result = await db.query(`
			SELECT 
				bp.id,
				bp.judul,
				bp.penulis,
				bp.penerbit,
				bp.tahun_terbit,
				bp.isbn,
				bp.jumlah_halaman,
				bp.deskripsi,
				bp.stok_tersedia,
				bp.stok_total,
				bp.sampul_buku,
				bp.genre_id,
				bp.status,
				bp.diajukan_oleh,
				bp.disetujui_oleh,
				bp.catatan_admin,
				bp.created_at,
				bp.updated_at,
				g.nama_genre
			FROM buku_pending bp
			LEFT JOIN genre g ON bp.genre_id = g.id
			WHERE bp.status = 'pending'
			ORDER BY bp.created_at DESC
		`);
		return NextResponse.json(result.rows);
	} catch (error) {
		return NextResponse.json({ message: 'Failed to fetch pending books', error: error.message }, { status: 500 });
	}
}

export async function POST(req) {
	const { ok } = requireRole(req, [ROLES.ADMIN]);
	if (!ok) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

	await initDb();
	const db = getDb();

	let body;
	try {
		body = await req.json();
	} catch {
		return NextResponse.json({ message: 'Invalid JSON body' }, { status: 400 });
	}

	const { bookId, approve = true } = body || {};
	if (!bookId) return NextResponse.json({ message: 'bookId required' }, { status: 400 });

	// Get admin ID from token
	const token = req.headers.get('authorization')?.split(' ')[1];
	const { verifyJwt } = require('@/lib/auth'); // Dynamic import to avoid circular dep if any
	const payload = verifyJwt(token);
	const adminId = payload?.sub ? Number(payload.sub) : null;

	try {
		let resultBook;
		await withTransaction(async (client) => {
			// 1. Get pending book
			const pendingRes = await client.query(`SELECT * FROM buku_pending WHERE id = $1`, [bookId]);
			if (pendingRes.rows.length === 0) {
				throw new Error('Pending book not found');
			}
			const pending = pendingRes.rows[0];

			if (pending.status !== 'pending') {
				throw new Error('Book is not in pending status');
			}

			if (approve) {
				// 2. Insert into buku
				const insertRes = await client.query(`
					INSERT INTO buku (
						judul, penulis, penerbit, tahun_terbit, isbn, jumlah_halaman,
						deskripsi, stok_tersedia, stok_total, sampul_buku, genre_id,
						is_approved, created_at
					) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, CURRENT_TIMESTAMP)
					RETURNING *
				`, [
					pending.judul, pending.penulis, pending.penerbit, pending.tahun_terbit,
					pending.isbn, pending.jumlah_halaman, pending.deskripsi,
					pending.stok_tersedia, pending.stok_total, pending.sampul_buku,
					pending.genre_id
				]);
				resultBook = insertRes.rows[0];
				const newBookId = resultBook.id;

				// 3. Copy tags
				const tagsRes = await client.query(`SELECT tag_id FROM buku_pending_tags WHERE buku_pending_id = $1`, [bookId]);
				for (const tagRow of tagsRes.rows) {
					await client.query(`
						INSERT INTO buku_tags (buku_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING
					`, [newBookId, tagRow.tag_id]);
				}

				// 4. Update pending status
				await client.query(`
					UPDATE buku_pending 
					SET status = 'approved', disetujui_oleh = $1, updated_at = CURRENT_TIMESTAMP 
					WHERE id = $2
				`, [adminId, bookId]);
			} else {
				// Reject
				await client.query(`
					UPDATE buku_pending 
					SET status = 'rejected', disetujui_oleh = $1, updated_at = CURRENT_TIMESTAMP 
					WHERE id = $2
				`, [adminId, bookId]);
			}
		});

		if (approve && resultBook) {
			return NextResponse.json({ success: true, message: 'Book approved and published', book: resultBook });
		} else {
			return NextResponse.json({ success: true, message: 'Book rejected' });
		}

	} catch (error) {
		console.error('Approve error:', error);
		return NextResponse.json({ message: 'Approve failed', error: error.message }, { status: 500 });
	}
}





