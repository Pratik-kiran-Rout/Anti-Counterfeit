require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');
const multer = require('multer');

const app = express();
app.use(bodyParser.json());
app.use(cors());

const port = process.env.PORT || 5000;

const productUploadDir = path.join(__dirname, 'public/uploads/product');
const profileUploadDir = path.join(__dirname, 'public/uploads/profile');
fs.mkdirSync(productUploadDir, { recursive: true });
fs.mkdirSync(profileUploadDir, { recursive: true });

const client = new Pool({
    host: process.env.PG_HOST || "localhost",
    user: process.env.PG_USER || "postgres",
    port: process.env.PG_PORT ? parseInt(process.env.PG_PORT, 10) : 5432,
    password: process.env.PG_PASSWORD || "postgres",
    database: process.env.PG_DATABASE || "postgres"
});

const creditsQrRouter = require('./credits_qr')(client);
app.use('/', creditsQrRouter);
app.use('/api', creditsQrRouter);

client.query('SELECT 1').then(() => {
    console.log("Connected to PostgreSQL database successfully");
}).catch(err => {
    console.warn("PostgreSQL Notice: Database not connected (" + err.message + "). Start PostgreSQL to enable database operations.");
});

app.get('/health', async (req, res) => {
    try {
        await client.query('SELECT 1');
        res.status(200).json({ status: 'ok', database: 'connected' });
    } catch (err) {
        res.status(503).json({ status: 'degraded', database: err.message });
    }
});

// auth

function createAccount(username , password, role){
    const res =  client.query('INSERT INTO auth (username, password, role) VALUES ($1, $2, $3)', [username, password, role], (err, res)=>{
        if(err){
            console.log(err.message);
        }else{
            console.log('Data insert successful');
        }
    })
}

function changePassword(username, password){
    const res =  client.query('UPDATE auth SET password = $1 WHERE username = $2', [password, username], (err, res)=>{
        if(err){
            console.log(err.message);
        }else{
            console.log('Data update successful');
        }
    })
}

// profile

function createProfile(username, name , description, website, location, image, role){
    client.query('INSERT INTO profile (username, name, description, website, location, image, role) VALUES ($1, $2, $3, $4, $5, $6, $7)', 
        [username, name, description, website, location, image, role], (err, res)=>{
            if(err){
                console.log(err.message);
            }else{
                console.log('Data insert successful');
            }
        })

}

// product

const storageProduct = multer.diskStorage({
    destination: path.join(__dirname, 'public/uploads/product'),
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    }
})

const storageProfile = multer.diskStorage({
    destination: path.join(__dirname, 'public/uploads/profile'),
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    }
})

function addProduct(serialNumber, name , brand){
    client.query('INSERT INTO product (serialNumber, name, brand) VALUES ($1, $2, $3)', 
        [serialNumber, name, brand], (err, res)=>{
            if(err){
                console.log(err.message);
            }else{
                console.log('Data insert successful');
            }
        })

}


// auth
app.get('/authAll', async (req, res)=>{
    const data =  await client.query('Select * from auth');
    console.log(data);
    res.header('Access-Control-Allow-Credentials', true);
    res.send(data.rows);
    console.log("Data sent successfully0");
});

const saltRounds = 10;
app.post('/auth/:username/:password', async (req, res) => {
    const { username, password } = req.params;
    try {
        const data = await client.query('SELECT * FROM auth WHERE username = $1', [username]);
        if (data.rows.length > 0) {
            const storedPassword = data.rows[0].password;
            const isBcryptHash = typeof storedPassword === 'string' && storedPassword.startsWith('$2');
            const passwordMatch = isBcryptHash
                ? await bcrypt.compare(password, storedPassword)
                : password === storedPassword;

            if (passwordMatch) {
                res.status(200).send(data.rows);
            } else {
                res.status(401).send('Invalid password');
            }
        } else {
            res.status(404).send('User not found');
        }
    } catch (error) {
        console.error("Error fetching user data:", error);
        res.status(500).send('Internal Server Error');
    }
});

app.post('/addaccount', async (req, res) => {
    const { username, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    createAccount(username, hashedPassword, role);
    res.send('Data inserted');
});

app.post('/changepsw', async (req, res) => {
    const { username, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    changePassword(username, hashedPassword);
    res.send('Data updated');
});

// profile 

app.get('/profileAll', async (req, res) => {
    const data = await client.query('Select * from profile');
    res.header('Access-Control-Allow-Credentials', true);
    res.send(data.rows);
});

app.get('/profile/:username', async (req, res) => {
    const { username } = req.params;
    const data = await client.query('SELECT * FROM profile WHERE username = $1', [username]);
    res.send(data.rows);
});

app.post('/addprofile', (req, res)=>{
    const {username, name, description, website, location, image, role} = req.body;
    console.log("image",image);
    createProfile(username, name, description, website, location, image, role);
    res.send('Data inserted');

});

// image

app.post('/upload/profile', (req, res) => {
    let upload = multer({ storage: storageProfile }).single('image');

    upload(req, res, (err) => {
        if (!req.file) {
            return res.status(400).send('Please select an image to upload');
        } else if (err instanceof multer.MulterError) {
            return res.status(400).send(err);
        } else if (err) {
            return res.status(500).send(err);
        }
        return res.status(200).json({ success: 1, filename: req.file.filename });
    });
});

// product

app.post('/upload/product', (req, res) => {
    let upload = multer({ storage: storageProduct }).single('image');

    upload(req, res, (err) => {
        if (!req.file) {
            return res.status(400).send('Please select an image to upload');
        } else if (err instanceof multer.MulterError) {
            return res.status(400).send(err);
        } else if (err) {
            return res.status(500).send(err);
        }
        return res.status(200).json({ success: 1, filename: req.file.filename });
    });
});

app.get('/file/profile/:fileName', function (req, res) {
    const {fileName} = req.params;
    const filePath = path.join(__dirname, 'public/uploads/profile', fileName);
    console.log('Serving file from:', filePath);
    res.sendFile(filePath);
});

app.get('/file/product/:fileName', function (req, res) {
    const {fileName} = req.params;
    const filePath = path.join(__dirname, 'public/uploads/product', fileName);
    console.log('Serving file from:', filePath);

    res.sendFile(filePath);
});


app.get('/product/serialNumber', async (req, res)=>{
    const data =  await client.query(`SELECT serialNumber FROM product`);
    res.send(data.rows);
});

app.post('/addproduct', (req, res)=>{
    const {serialNumber, name, brand} = req.body;
    addProduct(serialNumber, name, brand);
    res.send('Data inserted');

});

app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});
