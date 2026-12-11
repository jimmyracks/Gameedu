CREATE TABLE sesi_state (
  sesi_id INT UNSIGNED NOT NULL,
  state_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (sesi_id),
  CONSTRAINT fk_sesi_state_sesi FOREIGN KEY (sesi_id) REFERENCES sesi (id) ON DELETE CASCADE
) ENGINE=InnoDB;

ALTER TABLE petak_sawah
  ADD COLUMN pemilik_siswa_id INT UNSIGNED NULL AFTER tim_pemilik,
  ADD COLUMN status ENUM('kosong', 'dikuasai', 'netral') NOT NULL DEFAULT 'kosong' AFTER pemilik_siswa_id,
  ADD KEY idx_petak_sawah_pemilik (sesi_id, pemilik_siswa_id),
  ADD CONSTRAINT fk_petak_sawah_siswa FOREIGN KEY (pemilik_siswa_id) REFERENCES siswa (id) ON DELETE SET NULL;
