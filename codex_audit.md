# Audit alur approval dan resume BLAY

Saya membaca ulang executor, director, memory, endpoint API, dan tes terkait. Saat ini hasil Research sudah tersimpan di `tasks[].result` dalam JSON plan SQLite, tetapi tidak ada catatan review yang terikat ke versi hasil. Context hanya hidup selama satu pemanggilan `execute_plan()`. Approval di director hanya berlaku untuk persetujuan awal plan; executor menolak plan dengan execution `needs_review`.

## Tahapan implementasi yang disarankan

1. **Persistenkan review Research dan identitas hasilnya.** Saat Research mengembalikan `needs_review`, simpan hasil, status review `pending`, dan hash SHA-256 dari representasi JSON hasil yang deterministik. Catat event review diajukan. Belum mengaktifkan approval atau resume pada tahap ini.
2. **Tambahkan keputusan review.** Buat operasi approve/reject yang memeriksa project sedang menunggu review dan hash hasil yang disetujui masih cocok. Simpan keputusan, waktu, dan event-nya. Pisahkan alur ini dari approval awal plan.
3. **Tambahkan resume dari Tech.** Executor memvalidasi review yang disetujui, membangun context dari hasil task yang tersimpan, melewati Research, lalu melanjutkan Tech dan QA. Hasil task dan progres tetap disimpan supaya pemanggilan ulang tidak menjalankan ulang task yang sudah selesai.
4. **Perkuat lifecycle dan edge case.** Tambahkan kedaluwarsa review, penolakan, hasil yang berubah, dan proteksi terhadap resume ganda atau bersamaan.

## Tahap pertama paling aman

Tahap pertama sebaiknya hanya memperjelas dan menguji penyimpanan snapshot hasil Research beserta hash dan status review. Batas ini memberi fondasi untuk approval yang dapat diverifikasi, tanpa mengubah perilaku keputusan atau menjalankan ulang alur agent.

File yang kemungkinan disentuh:

- [executor.py](app/core/executor.py): ketika agent meminta review, bentuk dan simpan metadata review yang terikat ke hasil.
- [memory.py](app/core/memory.py): hanya bila perlu menambahkan helper pencatatan event atau penyimpanan metadata; plan JSON saat ini sudah dapat menyimpan field tambahan.
- [test_executor.py](tests/test_executor.py): pastikan hasil Research, hash, status `pending`, dan event review ikut tersimpan.
- [test_memory.py](tests/test_memory.py): bila helper/event memory baru ditambahkan.

Saya tidak akan mengubah file pada langkah ini. Tidak ada commit atau push.
