const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Set up EJS as the templating engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware to parse form data and serve static files
app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.static('public'));

// Connect to (or create) the SQLite database
const db = new sqlite3.Database('./database.db', (err) => {
  if (err) {
    console.error('Could not connect to database:', err.message);
    process.exit(1); // Exit the app if database connection fails
  }
  console.log('Connected to SQLite database');
});

// Create tables if they do not exist
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS sysusers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    prefix TEXT,
    firstname TEXT NOT NULL,
    lastname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL,
    hospital TEXT NOT NULL,
    department TEXT,
    position TEXT,
    phone TEXT,
    license_number TEXT,
    specialization TEXT,
    years_of_experience INTEGER,
    is_active BOOLEAN DEFAULT 1,
    last_login DATETIME,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS doctors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    specialty TEXT NOT NULL,
    license TEXT NOT NULL,
    hospital TEXT NOT NULL,
    email TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    hospitalNo TEXT NOT NULL,
    hospitalName TEXT NOT NULL,
    admissionDate TEXT NOT NULL,
    admissionTime TEXT NOT NULL,
    rupturedMembrane TEXT NOT NULL,
    para INTEGER NOT NULL,
    gravida INTEGER NOT NULL,
    dob TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS trackData (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patientId INTEGER NOT NULL,
    hoursSincePartogram INTEGER NOT NULL,
    fetalHeartRate TEXT NOT NULL,
    liquor TEXT NOT NULL,
    moulding TEXT NOT NULL,
    dilation REAL NOT NULL,
    descent REAL NOT NULL,
    contractions INTEGER NOT NULL,
    oxytocinUnits REAL NOT NULL,
    oxytocinDrops REAL NOT NULL,
    systolicPulse INTEGER NOT NULL,
    diastolicPulse INTEGER NOT NULL,
    urineAcetone TEXT NOT NULL,
    urineVolume REAL NOT NULL,
    urineProtein TEXT NOT NULL,
    temperature REAL NOT NULL,
    recordedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patientId) REFERENCES patients(id)
  )`);
});

// Route: Show login/landing page
app.get('/', (req, res) => {
  res.render('index'); // This will be your login/landing page
});

// Route: Show main dashboard (moved from old index route)
app.get('/main', (req, res) => {
  db.all('SELECT * FROM doctors', (err, doctors) => {
    if (err) {
      console.error('Error retrieving doctors:', err.message);
      return res.status(500).send("Error retrieving doctors");
    }

    db.all('SELECT * FROM patients', (err, patients) => {
      if (err) {
        console.error('Error retrieving patients:', err.message);
        return res.status(500).send("Error retrieving patients");
      }

      res.render('main', { doctors, patients });
    });
  });
});


// Route: Handle user registration
app.post('/register', async (req, res) => {
  try {
    const {
      prefix, firstname, lastname, email, role, hospital, department, position,
      phone, license_number, specialization, years_of_experience, password
    } = req.body;

    // Validate required fields
    if (!firstname || !lastname || !email || !role || !hospital || !password) {
      return res.status(400).json({ 
        success: false,
        error: "Required fields must be filled" 
      });
    }

    // Check if email already exists
    const emailCheck = await db.get(
      "SELECT email FROM sysusers WHERE email = ?",
      [email]
    );
    
    if (emailCheck) {
      return res.status(400).json({
        success: false,
        error: "Email already exists"
      });
    }

    // Insert new user
    const result = await db.run(
      `INSERT INTO sysusers (
        prefix, firstname, lastname, email, role, hospital, department, position,
        phone, license_number, specialization, years_of_experience, password
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        prefix, firstname, lastname, email, role, hospital, department, position,
        phone, license_number, specialization, years_of_experience, password
      ]
    );

    res.json({
      success: true,
      message: "Registration successful",
      userId: result.lastID
    });

  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({
      success: false,
      error: "Server error during registration"
    });
  }
});



// GET all users
app.get('/api/users', async (req, res) => {
  try {
    const users = await db.all(`
      SELECT id, prefix, firstname, lastname, email, role, hospital, 
             department, position, phone, license_number, 
             specialization, years_of_experience 
      FROM sysusers
    `);
    res.json(users);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// GET single user
app.get('/api/users/:id', async (req, res) => {
  try {
    const user = await db.get(
      `SELECT id, prefix, firstname, lastname, email, role, hospital, 
              department, position, phone, license_number, 
              specialization, years_of_experience 
       FROM sysusers 
       WHERE id = ?`,
      [req.params.id]
    );
    
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ error: "User not found" });
    }
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// DELETE user
app.delete('/api/users/:id', async (req, res) => {
  try {
    const result = await db.run(
      "DELETE FROM sysusers WHERE id = ?",
      [req.params.id]
    );
    
    if (result.changes > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "User not found" });
    }
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ error: "Failed to delete user" });
  }
});




// Render users list
app.get('/users', async (req, res) => {
  try {
    const users = await db.all(`
      SELECT id, prefix, firstname, lastname, email, role, hospital, 
             department, position, phone, license_number, 
             specialization, years_of_experience 
      FROM sysusers
    `) || []; // Ensure users is always an array

    res.render('users', { users });
  } catch (err) {
    console.error('Error fetching users:', err.message); // More specific error logging
    res.status(500).render('error', { message: 'Failed to fetch users. Please try again later.' });
  }
});





















// Route: Handle login
app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    // Input validation
    if (!email || !password) {
        return res.status(400).json({
            success: false,
            message: "📧 Email and password are required"
        });
    }

    // Basic email format validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            success: false,
            message: "📧 Please enter a valid email address"
        });
    }

    try {
        // Find user by email (never search by password directly)
        const user = await new Promise((resolve, reject) => {
            db.get('SELECT * FROM sysusers WHERE email = ?', [email], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        // User not found
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "🔐 Invalid email or password"
            });
        }

        // Verify password (in a real app, use bcrypt.compare for hashed passwords)
        if (user.password !== password) {
            return res.status(401).json({
                success: false,
                message: "🔐 Invalid email or password"
            });
        }

        // Update last login time
        try {
            await new Promise((resolve, reject) => {
                db.run(
                    'UPDATE sysusers SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
                    [user.id],
                    (err) => err ? reject(err) : resolve()
                );
            });
        } catch (updateErr) {
            console.error('⚠️ Error updating last login:', updateErr.message);
            // Continue with login even if last login update fails
        }

        // Create session
        req.session.user = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role
        };

        // Successful login
        return res.json({
            success: true,
            message: "🎉 Login successful! Redirecting...",
            redirect: '/main'
        });

    } catch (err) {
        console.error('⚠️ Login error:', err.message);
        return res.status(500).json({
            success: false,
            message: "🚨 An error occurred during login. Please try again."
        });
    }
});



















// All your existing routes for doctors, patients, and tracking data remain the same
// Route: Handle doctor form submission
app.post('/add-doctor', (req, res) => {
  const { name, specialty, license, hospital, email } = req.body;

  if (!name || !specialty || !license || !hospital || !email) {
    return res.status(400).send("All doctor fields are required");
  }

  const stmt = db.prepare(
    'INSERT INTO doctors (name, specialty, license, hospital, email) VALUES (?, ?, ?, ?, ?)'
  );
  
  stmt.run(name, specialty, license, hospital, email, (err) => {
    if (err) {
      console.error('Error inserting doctor data:', err.message);
      return res.status(500).send("Error inserting doctor data");
    }
    res.redirect('/main');
  });

  stmt.finalize();
});

// Route: Handle patient form submission
app.post('/add-patient', (req, res) => {
  const { name, hospitalNo, hospitalName, admissionDate, admissionTime, rupturedMembrane, para, gravida, dob } = req.body;

  if (!name || !hospitalNo || !hospitalName || !admissionDate || !admissionTime || !rupturedMembrane || para === undefined || gravida === undefined || !dob) {
    return res.status(400).send("All patient fields are required");
  }

  const stmt = db.prepare(
    `INSERT INTO patients (name, hospitalNo, hospitalName, admissionDate, admissionTime, rupturedMembrane, para, gravida, dob)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  stmt.run(name, hospitalNo, hospitalName, admissionDate, admissionTime, rupturedMembrane, para, gravida, dob, (err) => {
    if (err) {
      console.error('Error inserting patient data:', err.message);
      return res.status(500).send("Error inserting patient data");
    }
    res.redirect('/main');
  });

  stmt.finalize();
});

// Route: Fetch tracked data for a specific patient
app.get('/tracked-data', (req, res) => {
  const patientId = req.query.patientId;

  if (!patientId) {
    return res.status(400).json({ error: 'Patient ID is required' });
  }

  db.all(
    `SELECT hoursSincePartogram, fetalHeartRate, dilation, descent, contractions 
     FROM trackData 
     WHERE patientId = ? 
     ORDER BY hoursSincePartogram`,
    [patientId],
    (err, rows) => {
      if (err) {
        console.error('Error retrieving tracked data:', err.message);
        return res.status(500).json({ error: 'Error retrieving tracked data' });
      }

      res.json(rows);
    }
  );
});

// Route: Render the tracked.ejs page
app.get('/tracked', (req, res) => {
  const patientId = req.query.patientId;

  if (!patientId) {
    return res.status(400).send('Patient ID is required to view tracked data.');
  }

  res.render('tracked', { patientId });
});

// Route: Show patients and tracked data
app.get('/trackme', (req, res) => {
  db.all('SELECT * FROM patients', (err, patients) => {
    if (err) {
      console.error('Error retrieving patients:', err.message);
      return res.status(500).send("Error retrieving patients");
    }

    db.all(
      `SELECT trackData.*, patients.name 
       FROM trackData 
       JOIN patients ON trackData.patientId = patients.id
       ORDER BY trackData.recordedAt DESC`,
      (err, trackedData) => {
        if (err) {
          console.error('Error retrieving tracked data:', err.message);
          return res.status(500).send("Error retrieving tracked data");
        }

        res.render('trackme', { patients, trackedData });
      }
    );
  });
});

// Route: Handle tracking data submission
app.post('/track-patient', (req, res) => {
  const {
    patientId,
    hoursSincePartogram,
    fetalHeartRate,
    liquor,
    moulding,
    dilation,
    descent,
    contractions,
    oxytocinUnits,
    oxytocinDrops,
    systolicPulse,
    diastolicPulse,
    urineAcetone,
    urineVolume,
    urineProtein,
    temperature
  } = req.body;

  const stmt = db.prepare(
    `INSERT INTO trackData (
      patientId, hoursSincePartogram, fetalHeartRate, liquor, moulding, dilation, descent, 
      contractions, oxytocinUnits, oxytocinDrops, systolicPulse, diastolicPulse, 
      urineAcetone, urineVolume, urineProtein, temperature
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  stmt.run(
    patientId, hoursSincePartogram, fetalHeartRate, liquor, moulding, dilation, descent,
    contractions, oxytocinUnits, oxytocinDrops, systolicPulse, diastolicPulse, 
    urineAcetone, urineVolume, urineProtein, temperature,
    (err) => {
      if (err) {
        console.error('Error inserting tracking data:', err.message);
        return res.status(500).send("Error inserting tracking data");
      }
      res.redirect('/trackme');
    }
  );

});




app.get('/register', (req, res) => {
  res.render('register'); // Assuming you have a 'register.ejs' template
});







// 404 Handler
app.use((req, res) => {
  res.status(404).send("Page not found");
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});