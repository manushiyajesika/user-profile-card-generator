const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Middleware to read form data and serve public/index.html
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// 2. Connect to SQLite database and create table
const db = new sqlite3.Database('./profiles.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
  }
});

db.run(`
  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    bio TEXT NOT NULL,
    skills TEXT NOT NULL,
    social_link TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// 3. String Manipulation Functions
function createInitials(fullName) {
  const words = fullName.trim().split(/\s+/);
  if (words.length === 1) {
    return words[0].substring(0, 2).toUpperCase();
  }
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function cleanSkills(skillsString) {
  return skillsString
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

// 4. Handle Form Submission
app.post('/create-profile', (req, res) => {
  const name = req.body.name.trim();
  const bio = req.body.bio.trim();
  const skillsArray = cleanSkills(req.body.skills);
  const socialLink = req.body.socialLink.trim();

  const initials = createInitials(name);
  const skillsForDb = skillsArray.join(', ');

  // Save record to database
  const insertSQL = `
    INSERT INTO profiles (name, bio, skills, social_link)
    VALUES (?, ?, ?, ?)
  `;

  db.run(insertSQL, [name, bio, skillsForDb, socialLink], function (err) {
    if (err) {
      console.error(err.message);
      return res.status(500).send('Database error while saving profile.');
    }

    // Create HTML badges for each skill
    const skillBadges = skillsArray
      .map(
        (skill) =>
          `<span style="background:#eef2ff; color:#2d1fb3; padding:5px 12px; border-radius:20px; font-size:13px; margin:4px; display:inline-block;">${skill}</span>`
      )
      .join('');

    // Send dynamic HTML profile card
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${name} - Profile Card</title>
        <style>
          body { font-family: Arial, sans-serif; background: #f4f6f9; padding: 40px; }
          .card { max-width: 400px; margin: auto; background: #fff; padding: 28px; border-radius: 14px; box-shadow: 0 6px 18px rgba(0,0,0,0.08); text-align: center; }
          .avatar { width: 72px; height: 72px; border-radius: 50%; background: #2d1fb3; color: #fff; font-size: 26px; font-weight: bold; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px; }
          .bio { color: #555; line-height: 1.5; margin-bottom: 16px; }
          .links { margin-top: 20px; }
          .links a { text-decoration: none; color: #2d1fb3; font-weight: bold; margin: 0 10px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="avatar">${initials}</div>
          <h2>${name}</h2>
          <p class="bio">${bio}</p>
          <div>${skillBadges}</div>
          <div class="links">
            <a href="${socialLink}" target="_blank">Visit Profile</a>
            <a href="/">Create Another</a>
          </div>
        </div>
      </body>
      </html>
    `);
  });
});

// Route to check all saved records in the database
app.get('/all-profiles', (req, res) => {
  db.all('SELECT * FROM profiles ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).send('Error reading database');
    res.json(rows);
  });
});

app.listen(PORT, () => {
  console.log(`Server started at http://localhost:${PORT}`);
});