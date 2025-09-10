const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const DATA_FILE = './data.json';

let data = { teams: {}, users: [] };
if (fs.existsSync(DATA_FILE)) {
  data = JSON.parse(fs.readFileSync(DATA_FILE));
} else {
  data.teams = {
    red: { name: "Red", bg: "#f7b2b2", tasks: {} },
    green: { name: "Green", bg: "#b2f7b7", tasks: {} },
    yellow: { name: "Yellow", bg: "#f7f7b2", tasks: {} },
    purple: { name: "Purple", bg: "#d2b2f7", tasks: {} }
  };
  data.users = [{ username: "h0use", team: null, admin: true }];
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

app.get('/api/data', (req, res) => {
  res.json(data);
});

app.post('/api/data', (req, res) => {
  data = req.body;
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
