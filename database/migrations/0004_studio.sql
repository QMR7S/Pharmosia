-- V0.5: structured instructor application, no automatic approval.
CREATE TABLE IF NOT EXISTS instructor_applications (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 specialization TEXT NOT NULL CHECK(length(trim(specialization)) BETWEEN 2 AND 150),
 institution TEXT NOT NULL CHECK(length(trim(institution)) BETWEEN 2 AND 150),
 bio TEXT NOT NULL CHECK(length(trim(bio)) BETWEEN 10 AND 2000),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 reviewed_at TEXT,
 CHECK(status='pending' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_instructor_applications_status ON instructor_applications(status,submitted_at);
INSERT OR IGNORE INTO disciplines(id,slug,name_ar,name_en) VALUES
 ('medicine','medicine','الطب','Medicine'),('pharmacy','pharmacy','الصيدلة','Pharmacy'),('dentistry','dentistry','طب الأسنان','Dentistry'),('nursing','nursing','التمريض','Nursing'),('engineering','engineering','الهندسة','Engineering'),('computing','computing','الحاسوب وتقنية المعلومات','Computing'),('science','science','العلوم','Sciences'),('law','law','القانون','Law'),('business','business','الإدارة والاقتصاد','Business and economics'),('humanities','humanities','العلوم الإنسانية','Humanities'),('other','other','تخصصات أخرى','Other disciplines');
