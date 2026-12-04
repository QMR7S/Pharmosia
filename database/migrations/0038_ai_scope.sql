-- AI model connections per place: 'app' (the app and the website) or 'bot' (the Telegram Mini App), each with its own keys.
-- Existing connections stay on the app.
ALTER TABLE ai_providers ADD COLUMN scope TEXT NOT NULL DEFAULT 'app' CHECK(scope IN ('app','bot'));
