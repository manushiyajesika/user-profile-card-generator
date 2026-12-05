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
            skills TEXT NOT NULL
        )
    `);
    saveDatabase();
    console.log('Connected to sql.js database.');
}

// Get all profiles
app.get('/api/profiles', (req, res) => {
    try {
        const stmt = db.prepare('SELECT id, name, bio, skills FROM profiles ORDER BY id DESC');
        const rows = [];
        while (stmt.step()) {
            rows.push(stmt.getAsObject());
        }
        stmt.free();
        res.json(rows);
    } catch (err) {
        console.error('Error fetching profiles:', err.message);
        res.status(500).json({ error: 'Failed to load profiles' });
    }
});

// Create a profile card
app.post('/api/profiles', (req, res) => {
    try {
        const { name, bio, skills } = req.body;
        if (!name || !bio || !skills) {
            return res.status(400).json({ error: 'Name, bio, and skills are required' });
        }

        db.run(
            'INSERT INTO profiles (name, bio, skills) VALUES (?, ?, ?)',
            [name, bio, skills]
        );
        saveDatabase();

        const lastIdResult = db.exec('SELECT last_insert_rowid() AS id');
        const id = lastIdResult[0]?.values[0]?.[0];

        res.status(201).json({ id, name, bio, skills });
    } catch (err) {
        console.error('Error saving profile:', err.message);
        res.status(500).json({ error: 'Failed to save profile' });
    }
});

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