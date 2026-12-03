-- 2026-12-03: the profile photo is kept on the server (a 256×256 JPEG the app makes on the device, at most ~45 KB),
-- so it follows the account to every device. Media storage (R2) can replace this later without changing the API.
ALTER TABLE user_profiles ADD COLUMN photo TEXT CHECK(photo IS NULL OR (length(photo) BETWEEN 100 AND 60000 AND photo GLOB 'data:image/jpeg;base64,*'));
