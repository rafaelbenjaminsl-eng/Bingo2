const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

let drawn = [];
let pool = [];
let players = {};
let hostId = null;

function newPool() {
  pool = Array.from({ length: 75 }, (_, i) => i + 1);
}
newPool();

function letter(n) {
  return 'BINGO'[Math.floor((n - 1) / 15)];
}

function makeCard() {
  const card = [];
  for (let c = 0; c < 5; c++) {
    const nums = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1);
    for (let i = nums.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    card.push(nums.slice(0, 5));
  }
  card[2][2] = 0;
  return card;
}

function sendPlayers() {
  io.emit('players', Object.values(players).map(p => p.name));
}

io.on('connection', (socket) => {
  socket.emit('state', { drawn });

  socket.on('join', (name) => {
    players[socket.id] = { name: String(name).slice(0, 20) || 'Jogador' };
    socket.emit('card', makeCard());
    sendPlayers();
  });

  socket.on('host', () => {
    hostId = socket.id;
    socket.emit('host-ok');
  });

  socket.on('draw', () => {
    if (socket.id !== hostId || pool.length === 0) return;
    const i = Math.floor(Math.random() * pool.length);
    const n = pool.splice(i, 1)[0];
    drawn.push(n);
    io.emit('drawn', { n, l: letter(n), drawn });
  });

  socket.on('bingo', () => {
    const p = players[socket.id];
    io.emit('bingo-call', p ? p.name : 'Alguém');
  });

  socket.on('reset', () => {
    if (socket.id !== hostId) return;
    drawn = [];
    newPool();
    for (const id of Object.keys(players)) {
      io.to(id).emit('card', makeCard());
    }
    io.emit('state', { drawn });
  });

  socket.on('disconnect', () => {
    delete players[socket.id];
    if (socket.id === hostId) hostId = null;
    sendPlayers();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Bingo rodando na porta ' + PORT));
