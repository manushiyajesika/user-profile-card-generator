const express = require('express');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const dbPath = path.join(__dirname, 'profiles.db');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

let db;

function saveDatabase() {
    if (!db) return;
    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
}

async function initDatabase() {
    const SQL = await initSqlJs();

    if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath);
        db = new SQL.Database(fileBuffer);
    } else {
        db = new SQL.Database();
    }

    db.run(`
        CREATE TABLE IF NOT EXISTS profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            bio TEXT NOT NULL,
            skills TEXT NOT NULL,
            social_link TEXT
        )
    `);
    saveDatabase();
    console.log('Connected to sql.js database.');
}

// Handle form submission from Generate Card
app.post('/create-profile', (req, res) => {
    try {
        const name = (req.body.name || '').trim();
        const bio = (req.body.bio || '').trim();
        const skills = (req.body.skills || '').trim();
        const socialLink = (req.body.social_link || req.body.socialLink || req.body.social || '').trim();

        if (!name || !bio || !skills) {
            return res.status(400).send('Name, bio, and skills are required.');
        }

        db.run(
            'INSERT INTO profiles (name, bio, skills, social_link) VALUES (?, ?, ?, ?)',
            [name, bio, skills, socialLink]
        );
        saveDatabase();

        const lastIdResult = db.exec('SELECT last_insert_rowid() AS id');
        const id = lastIdResult[0]?.values[0]?.[0];

        const profileData = {
            id,
            name,
            bio,
            skills,
            social_link: socialLink
        };

        // If submitted via fetch/AJAX expecting JSON, return JSON; otherwise render a profile card page
        if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json') && !req.headers.accept.includes('text/html'))) {
            return res.status(201).json(profileData);
        }

        const skillsList = skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => `<span style="display:inline-block;background:#eef2ff;color:#1e3a8a;padding:4px 10px;border-radius:999px;margin:3px;font-size:14px;">${escapeHtml(s)}</span>`)
            .join('');

        const safeSocial = socialLink && /^https?:\/\//i.test(socialLink)
            ? `<p style="margin-top:14px;"><a href="${escapeHtml(socialLink)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none;font-weight:600;">${escapeHtml(socialLink)}</a></p>`
            : (socialLink ? `<p style="margin-top:14px;color:#374151;">${escapeHtml(socialLink)}</p>` : '');

        res.status(201).send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Profile Card - ${escapeHtml(name)}</title>
                <style>
                    body { font-family: Arial, sans-serif; background: #f3f4f6; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: 16px; }
                    .card { background: #fff; border-radius: 12px; padding: 28px; max-width: 440px; width: 100%; box-shadow: 0 10px 25px rgba(0,0,0,0.08); }
                    h1 { margin: 0 0 8px; font-size: 24px; color: #111827; }
                    p.bio { margin: 0 0 16px; color: #4b5563; line-height: 1.5; }
                    .back-btn { display: inline-block; margin-top: 20px; padding: 10px 16px; background: #1d4ed8; color: #fff; text-decoration: none; border-radius: 8px; font-size: 14px; }
                </style>
            </head>
            <body>
                <div class="card">
                    <h1>${escapeHtml(name)}</h1>
                    <p class="bio">${escapeHtml(bio)}</p>
                    <div>${skillsList}</div>
                    ${safeSocial}
                    <a class="back-btn" href="/">Create Another Card</a>
                </div>
            </body>
            </html>
        `);
    } catch (err) {
        console.error('Error creating profile:', err.message);
        res.status(500).send('Failed to create profile card.');
    }
});

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

initDatabase()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error('Failed to initialize sql.js:', err.message);
        process.exit(1);
    });