CREATE TABLE guru (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  mapel VARCHAR(120) NULL,
  sekolah VARCHAR(180) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_guru_email (email)
) ENGINE=InnoDB;

CREATE TABLE kelas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  guru_id INT UNSIGNED NOT NULL,
  nama VARCHAR(120) NOT NULL,
  tahun_ajaran VARCHAR(20) NOT NULL,
  kode_gabung VARCHAR(24) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_kelas_kode_gabung (kode_gabung),
  KEY idx_kelas_guru (guru_id),
  CONSTRAINT fk_kelas_guru FOREIGN KEY (guru_id) REFERENCES guru (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE siswa (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kelas_id INT UNSIGNED NOT NULL,
  nama VARCHAR(120) NOT NULL,
  nis VARCHAR(32) NOT NULL,
  tim_default CHAR(1) NOT NULL DEFAULT 'A',
  login_terakhir DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_siswa_kelas_nis (kelas_id, nis),
  KEY idx_siswa_kelas (kelas_id),
  CONSTRAINT chk_siswa_tim CHECK (tim_default IN ('A', 'B', 'C', 'D')),
  CONSTRAINT fk_siswa_kelas FOREIGN KEY (kelas_id) REFERENCES kelas (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kuis (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  guru_id INT UNSIGNED NOT NULL,
  judul VARCHAR(180) NOT NULL,
  mapel VARCHAR(120) NOT NULL,
  bab VARCHAR(120) NOT NULL,
  kelas_sasaran VARCHAR(120) NULL,
  status ENUM('draf', 'siap') NOT NULL DEFAULT 'draf',
  PRIMARY KEY (id),
  KEY idx_kuis_guru_status (guru_id, status),
  CONSTRAINT fk_kuis_guru FOREIGN KEY (guru_id) REFERENCES guru (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE soal (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kuis_id INT UNSIGNED NOT NULL,
  tipe ENUM('pilihan_ganda', 'benar_salah', 'isian') NOT NULL,
  teks TEXT NOT NULL,
  bloom ENUM('C1', 'C2', 'C3', 'C4', 'C5', 'C6') NOT NULL,
  kesulitan ENUM('mudah', 'sedang', 'sulit') NOT NULL,
  durasi_detik INT UNSIGNED NOT NULL DEFAULT 30,
  pembahasan TEXT NULL,
  PRIMARY KEY (id),
  KEY idx_soal_kuis (kuis_id),
  CONSTRAINT fk_soal_kuis FOREIGN KEY (kuis_id) REFERENCES kuis (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE opsi (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  soal_id INT UNSIGNED NOT NULL,
  huruf CHAR(1) NOT NULL,
  teks VARCHAR(500) NOT NULL,
  is_kunci BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_opsi_soal_huruf (soal_id, huruf),
  KEY idx_opsi_soal_kunci (soal_id, is_kunci),
  CONSTRAINT chk_opsi_huruf CHECK (huruf IN ('A', 'B', 'C', 'D')),
  CONSTRAINT fk_opsi_soal FOREIGN KEY (soal_id) REFERENCES soal (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE sesi (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  guru_id INT UNSIGNED NOT NULL,
  kuis_id INT UNSIGNED NOT NULL,
  kelas_id INT UNSIGNED NOT NULL,
  nama VARCHAR(180) NOT NULL,
  template ENUM('speed_clash', 'rebut_sawah') NOT NULL,
  mode ENUM('latihan', 'arena') NOT NULL,
  kode_room CHAR(6) NOT NULL,
  status ENUM('draf', 'terjadwal', 'berlangsung', 'selesai') NOT NULL DEFAULT 'draf',
  jadwal DATETIME NULL,
  mulai_at DATETIME NULL,
  selesai_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sesi_kode_room (kode_room),
  KEY idx_sesi_guru_status (guru_id, status),
  KEY idx_sesi_kelas_status (kelas_id, status),
  CONSTRAINT fk_sesi_guru FOREIGN KEY (guru_id) REFERENCES guru (id) ON DELETE CASCADE,
  CONSTRAINT fk_sesi_kuis FOREIGN KEY (kuis_id) REFERENCES kuis (id) ON DELETE CASCADE,
  CONSTRAINT fk_sesi_kelas FOREIGN KEY (kelas_id) REFERENCES kelas (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE peserta_sesi (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sesi_id INT UNSIGNED NOT NULL,
  siswa_id INT UNSIGNED NOT NULL,
  tim CHAR(1) NOT NULL,
  poin INT NOT NULL DEFAULT 0,
  tereliminasi BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_peserta_sesi_siswa (sesi_id, siswa_id),
  KEY idx_peserta_sesi_tim (sesi_id, tim),
  CONSTRAINT chk_peserta_sesi_tim CHECK (tim IN ('A', 'B', 'C', 'D')),
  CONSTRAINT fk_peserta_sesi_sesi FOREIGN KEY (sesi_id) REFERENCES sesi (id) ON DELETE CASCADE,
  CONSTRAINT fk_peserta_sesi_siswa FOREIGN KEY (siswa_id) REFERENCES siswa (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE petak_sawah (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sesi_id INT UNSIGNED NOT NULL,
  baris TINYINT UNSIGNED NOT NULL,
  kolom TINYINT UNSIGNED NOT NULL,
  nilai INT UNSIGNED NOT NULL,
  tim_pemilik CHAR(1) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_petak_sawah_posisi (sesi_id, baris, kolom),
  CONSTRAINT chk_petak_sawah_posisi CHECK (baris BETWEEN 1 AND 5 AND kolom BETWEEN 1 AND 5),
  CONSTRAINT chk_petak_sawah_nilai CHECK (nilai IN (100, 200, 300, 500)),
  CONSTRAINT chk_petak_sawah_tim CHECK (tim_pemilik IS NULL OR tim_pemilik IN ('A', 'B', 'C', 'D')),
  CONSTRAINT fk_petak_sawah_sesi FOREIGN KEY (sesi_id) REFERENCES sesi (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE latihan (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  siswa_id INT UNSIGNED NOT NULL,
  kuis_id INT UNSIGNED NOT NULL,
  skor INT NOT NULL DEFAULT 0,
  mulai_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  selesai_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_latihan_siswa_waktu (siswa_id, mulai_at),
  KEY idx_latihan_kuis (kuis_id),
  CONSTRAINT fk_latihan_siswa FOREIGN KEY (siswa_id) REFERENCES siswa (id) ON DELETE CASCADE,
  CONSTRAINT fk_latihan_kuis FOREIGN KEY (kuis_id) REFERENCES kuis (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE jawaban (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  siswa_id INT UNSIGNED NOT NULL,
  soal_id INT UNSIGNED NOT NULL,
  opsi_id INT UNSIGNED NULL,
  sesi_id INT UNSIGNED NULL,
  latihan_id INT UNSIGNED NULL,
  isian VARCHAR(1000) NULL,
  benar BOOLEAN NOT NULL,
  waktu_ms INT UNSIGNED NOT NULL DEFAULT 0,
  yakin ENUM('ragu', 'cukup', 'yakin') NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jawaban_latihan_soal (latihan_id, soal_id),
  UNIQUE KEY uq_jawaban_sesi_siswa_soal (sesi_id, siswa_id, soal_id),
  KEY idx_jawaban_siswa_created (siswa_id, created_at),
  KEY idx_jawaban_sesi_soal (sesi_id, soal_id),
  KEY idx_jawaban_latihan (latihan_id),
  CONSTRAINT chk_jawaban_sumber CHECK ((sesi_id IS NULL) <> (latihan_id IS NULL)),
  CONSTRAINT fk_jawaban_siswa FOREIGN KEY (siswa_id) REFERENCES siswa (id) ON DELETE CASCADE,
  CONSTRAINT fk_jawaban_soal FOREIGN KEY (soal_id) REFERENCES soal (id) ON DELETE CASCADE,
  CONSTRAINT fk_jawaban_opsi FOREIGN KEY (opsi_id) REFERENCES opsi (id) ON DELETE SET NULL,
  CONSTRAINT fk_jawaban_sesi FOREIGN KEY (sesi_id) REFERENCES sesi (id) ON DELETE CASCADE,
  CONSTRAINT fk_jawaban_latihan FOREIGN KEY (latihan_id) REFERENCES latihan (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE smartboard (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  guru_id INT UNSIGNED NOT NULL,
  nama VARCHAR(120) NOT NULL,
  kode_pairing VARCHAR(32) NOT NULL,
  terakhir_aktif DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_smartboard_kode_pairing (kode_pairing),
  KEY idx_smartboard_guru (guru_id),
  CONSTRAINT fk_smartboard_guru FOREIGN KEY (guru_id) REFERENCES guru (id) ON DELETE CASCADE
) ENGINE=InnoDB;
