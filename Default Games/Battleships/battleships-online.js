import { signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { get, onValue, ref, runTransaction, set, update } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { auth, firebaseReady, realtimeDb } from '../../firebase.js';

const ROOM_PATH = 'battleshipsRooms';
const PRIVATE_PATH = 'battleshipsPrivate';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let activeRoom = null;
let unsubscribe = null;

function makeCode(length = 6) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => CODE_CHARS[byte % CODE_CHARS.length]).join('');
}

function emit(type, detail) {
  window.dispatchEvent(new CustomEvent(`battleships:${type}`, { detail }));
}

async function ensureSignedIn() {
  if (!firebaseReady || !auth || !realtimeDb) {
    throw new Error('Firebase is not configured. Check firebase-config.js.');
  }
  if (!auth.currentUser) await signInAnonymously(auth);
  return auth.currentUser;
}

function roomRef(code) {
  return ref(realtimeDb, `${ROOM_PATH}/${code}`);
}

async function listenToRoom(code) {
  activeRoom = code;
  unsubscribe?.();
  unsubscribe = onValue(roomRef(code), (snapshot) => {
    if (!snapshot.exists()) {
      emit('room-error', { message: 'This room no longer exists.' });
      return;
    }
    const room = snapshot.val();
    window.__battleshipsOnlineRoom = room;
    emit('room-update', { code, room, uid: auth.currentUser?.uid });
    if (room.status === 'setup' && room.battle?.round === 0 && auth.currentUser) {
      const ownPlayer = Object.values(room.players || {}).find((player) => player.uid === auth.currentUser.uid);
      if (ownPlayer?.ready) {
        void update(ref(realtimeDb, `${ROOM_PATH}/${code}/players/seat${ownPlayer.seat}`), { ready: false });
        void set(ref(realtimeDb, `${PRIVATE_PATH}/${code}/${auth.currentUser.uid}`), null);
      }
    }
    void resolveLockedRound(code, room);
  }, (error) => emit('room-error', { message: error.message }));
}

async function createRoom(mode, displayName) {
  const user = await ensureSignedIn();
  const roomMode = mode === 'teams' ? 'teams' : 'duel';
  const team = 1;
  const code = makeCode();
  const room = {
    version: 1,
    code,
    mode: roomMode,
    status: 'lobby',
    hostUid: user.uid,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: {
      seat1: { uid: user.uid, name: cleanName(displayName), seat: 1, team, ready: false, connected: true }
    },
    battle: {
      round: 1,
      turnTeam: 1,
      bonusUids: [],
      lockedShots: {},
      history: [],
      winnerTeam: null,
      rematch: {}
    }
  };
  await set(roomRef(code), room);
  await listenToRoom(code);
  return code;
}

function cleanName(value) {
  const name = String(value || '').trim().replace(/[<>]/g, '').slice(0, 20);
  return name || 'Admiral';
}

async function joinRoom(codeValue, displayName) {
  const user = await ensureSignedIn();
  const code = String(codeValue || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  if (code.length !== 6) throw new Error('Enter the six-character room code.');
  let assignedSeat = 0;
  const room = (await get(roomRef(code))).val();
  if (!room || room.status !== 'lobby') throw new Error('Room not found or the host has started the match.');
  const maxPlayers = room.mode === 'teams' ? 4 : 2;
  const existing = Object.values(room.players || {}).find((player) => player?.uid === user.uid);
  if (existing) assignedSeat = existing.seat;
  for (let seat = 1; seat <= maxPlayers && !assignedSeat; seat++) {
    if (room.players?.[`seat${seat}`]) continue;
    const seatRef = ref(realtimeDb, `${ROOM_PATH}/${code}/players/seat${seat}`);
    const proposed = {
      uid: user.uid,
      name: cleanName(displayName),
      seat,
      team: room.mode === 'teams' ? (seat % 2 ? 1 : 2) : seat,
      ready: false,
      connected: true
    };
    const result = await runTransaction(seatRef, (current) => current === null ? proposed : undefined, { applyLocally: false });
    if (result.committed && result.snapshot.val()?.uid === user.uid) assignedSeat = seat;
  }
  if (!assignedSeat) throw new Error('Room is full or the code is invalid.');
  await listenToRoom(code);
  return { code, seat: assignedSeat };
}

async function setFleet(ships) {
  if (!activeRoom) throw new Error('Join a room before deploying ships.');
  const user = await ensureSignedIn();
  const roomSnapshot = await get(roomRef(activeRoom));
  const room = roomSnapshot.val();
  const player = Object.values(room?.players || {}).find((entry) => entry.uid === user.uid);
  if (!player || room.status !== 'setup') throw new Error('This room is no longer accepting fleets.');
  const expectedCount = 5;
  if (!Array.isArray(ships) || ships.length !== expectedCount) throw new Error('Deploy all five ships before locking in.');
  await set(ref(realtimeDb, `${PRIVATE_PATH}/${activeRoom}/${user.uid}`), {
    ships: ships.map(({ id, name, hullCode, length, color, accent, row, col, orientation, cells }) => ({
      id: `seat${player.seat}_${id}`, name, hullCode, length, color, accent, row, col, orientation, cells
    })),
    updatedAt: Date.now()
  });
  await update(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/players/seat${player.seat}`), { ready: true });
  if (window.__battleshipsOnlineRoom?.players?.[`seat${player.seat}`]) {
    window.__battleshipsOnlineRoom.players[`seat${player.seat}`].ready = true;
  }
  await maybeStartBattle(activeRoom);
}

async function setPlayerTeam(seat, team) {
  if (!activeRoom) throw new Error('Join a room before selecting teams.');
  const user = await ensureSignedIn();
  const room = (await get(roomRef(activeRoom))).val();
  if (!room || room.status !== 'lobby') throw new Error('Teams can only be changed in the lobby.');
  if (room.hostUid !== user.uid) throw new Error('Only the host can select teams.');
  if (![1, 2].includes(Number(team))) throw new Error('Choose Team 1 or Team 2.');
  if (!room.players?.[`seat${seat}`]) throw new Error('That seat is empty.');
  await set(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/players/seat${seat}/team`), Number(team));
}

function teamsAreBalanced(room) {
  const players = Object.values(room?.players || {});
  const required = room?.mode === 'teams' ? 4 : 2;
  return players.length === required &&
    players.filter((player) => player.team === 1).length === required / 2 &&
    players.filter((player) => player.team === 2).length === required / 2;
}

async function startLobbyGame() {
  if (!activeRoom) throw new Error('Create or join a room first.');
  const user = await ensureSignedIn();
  const room = (await get(roomRef(activeRoom))).val();
  if (!room || room.status !== 'lobby') throw new Error('This lobby is no longer waiting to start.');
  if (room.hostUid !== user.uid) throw new Error('Only the host can start the game.');
  if (!teamsAreBalanced(room)) throw new Error('Fill every seat and balance both teams before starting.');
  const result = await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/status`), (status) => {
    if (status === 'lobby') return 'setup';
    return undefined;
  }, { applyLocally: false });
  if (!result.committed) throw new Error('The lobby changed before the game could start.');
}

async function maybeStartBattle(code) {
  await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${code}/status`), (status) => {
    const room = window.__battleshipsOnlineRoom;
    const required = room?.mode === 'teams' ? 4 : 2;
    const players = Object.values(room?.players || {});
    if (status !== 'setup' || players.length !== required || players.some((player) => !player.ready)) return;
    return 'playing';
  }, { applyLocally: false });
}

async function lockShot(row, col) {
  if (!activeRoom) throw new Error('Join a room before firing.');
  const user = await ensureSignedIn();
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= 14 || col >= 14) return;
  const result = await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/battle`), (battle) => {
    const roomCache = window.__battleshipsOnlineRoom;
    const player = Object.values(roomCache?.players || {}).find((entry) => entry.uid === user.uid);
    if (!battle || !player || battle.winnerTeam || player.team !== battle.turnTeam) return;
    if (battle.bonusUids?.length && !battle.bonusUids.includes(user.uid)) return;
    if (battle.lockedShots?.[user.uid]) return;
    if ((battle.history || []).some((shot) => shot.row === row && shot.col === col)) return;
    if (Object.values(battle.lockedShots || {}).some((shot) => shot.row === row && shot.col === col)) return;
    battle.lockedShots = battle.lockedShots || {};
    battle.lockedShots[user.uid] = { row, col, at: Date.now() };
    return battle;
  }, { applyLocally: false });
  if (!result.committed) throw new Error('Your team cannot fire right now, or that sector is already locked.');
}

function activeShooters(room, battle) {
  const players = Object.values(room.players || {});
  if (battle.bonusUids?.length) return battle.bonusUids;
  return players.filter((player) => player.team === battle.turnTeam).map((player) => player.uid);
}

function allShipsFromPrivate(players, fleetData) {
  return players.flatMap((player) => (fleetData[player.uid]?.ships || []).map((ship) => ({
    ...ship,
    id: ship.id,
    ownerUid: player.uid
  })));
}

async function resolveLockedRound(code, room) {
  const user = auth.currentUser;
  const battle = room?.battle;
  if (!user || room.status !== 'playing' || !battle || battle.winnerTeam || battle.resolvingBy) return;
  const viewer = Object.values(room.players || {}).find((player) => player.uid === user.uid);
  if (!viewer || viewer.team === battle.turnTeam) return;
  const shooters = activeShooters(room, battle);
  if (!shooters.length || shooters.some((uid) => !battle.lockedShots?.[uid])) return;

  const battleRef = ref(realtimeDb, `${ROOM_PATH}/${code}/battle`);
  const claim = await runTransaction(battleRef, (current) => {
    if (!current || current.winnerTeam || current.resolvingBy || current.round !== battle.round) return;
    if (shooters.some((uid) => !current.lockedShots?.[uid])) return;
    current.resolvingBy = user.uid;
    return current;
  }, { applyLocally: false });
  if (!claim.committed) return;

  try {
    const defenders = Object.values(room.players || {}).filter((player) => player.team === viewer.team);
    const snapshots = await Promise.all(defenders.map((player) => get(ref(realtimeDb, `${PRIVATE_PATH}/${code}/${player.uid}`))));
    const privateFleets = Object.fromEntries(defenders.map((player, index) => [player.uid, snapshots[index].val() || {}]));
    const ships = allShipsFromPrivate(defenders, privateFleets);
    const previous = battle.history || [];
    const previouslyHit = new Set(previous
      .filter((item) => item.targetTeam === viewer.team && item.hit)
      .map((item) => `${item.row},${item.col}`));
    const newResults = shooters.map((shooterUid) => {
      const shot = battle.lockedShots[shooterUid];
      const ship = ships.find((candidate) => candidate.cells?.some((cell) => cell.row === shot.row && cell.col === shot.col));
      return {
        round: battle.round,
        shooterUid,
        team: battle.turnTeam,
        targetTeam: viewer.team,
        row: shot.row,
        col: shot.col,
        hit: Boolean(ship),
        shipId: ship?.id || null,
        shipName: ship?.name || null,
        sunk: false,
        at: Date.now()
      };
    });
    const hitCoords = new Set([
      ...previouslyHit,
      ...newResults.filter((result) => result.hit).map((result) => `${result.row},${result.col}`)
    ]);
    for (const result of newResults) {
      const ship = ships.find((candidate) => candidate.id === result.shipId);
      result.sunk = Boolean(ship && ship.cells.every((cell) => hitCoords.has(`${cell.row},${cell.col}`)));
    }
    const history = [...previous, ...newResults];
    const sunkShips = new Set(history
      .filter((result) => result.targetTeam === viewer.team && result.sunk)
      .map((result) => result.shipId));
    const winnerTeam = ships.length > 0 && sunkShips.size >= ships.length ? battle.turnTeam : null;
    const successfulShooters = newResults.filter((result) => result.hit).map((result) => result.shooterUid);
    const nextBattle = {
      ...battle,
      history,
      round: battle.round + 1,
      turnTeam: successfulShooters.length ? battle.turnTeam : viewer.team,
      bonusUids: successfulShooters,
      lockedShots: {},
      resolvingBy: null,
      winnerTeam
    };
    await set(battleRef, nextBattle);
    if (winnerTeam) await update(roomRef(code), { status: 'finished', updatedAt: Date.now() });
  } catch (error) {
    await update(battleRef, { resolvingBy: null });
    emit('room-error', { message: error.message });
  }
}

async function requestRematch() {
  if (!activeRoom) return;
  const user = await ensureSignedIn();
  const player = Object.values(window.__battleshipsOnlineRoom?.players || {}).find((entry) => entry.uid === user.uid);
  if (!player) throw new Error('You are no longer in this room.');
  const battleRef = ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/battle`);
  await update(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/battle/rematch`), { [user.uid]: true });
  const snapshot = await get(roomRef(activeRoom));
  const room = snapshot.val();
  const roster = Object.values(room?.players || {});
  if (roster.length && roster.every((entry) => room.battle?.rematch?.[entry.uid])) {
    const resetBattle = {
      round: 0,
      turnTeam: 1,
      bonusUids: [],
      lockedShots: {},
      history: [],
      winnerTeam: null,
      rematch: {}
    };
    const latest = (await get(roomRef(activeRoom))).val();
    if (latest.status !== 'finished') return;
    await update(roomRef(activeRoom), { status: 'setup', updatedAt: Date.now(), battle: resetBattle });
  }
}

function leaveRoom() {
  unsubscribe?.();
  unsubscribe = null;
  activeRoom = null;
}

window.BattleshipsOnline = {
  createRoom,
  joinRoom,
  setPlayerTeam,
  startLobbyGame,
  leaveRoom,
  setFleet,
  lockShot,
  readTeamFleets: async () => {
    if (!activeRoom || !auth.currentUser) return {};
    const room = (await get(roomRef(activeRoom))).val();
    const self = Object.values(room?.players || {}).find((player) => player.uid === auth.currentUser.uid);
    if (!self) return {};
    const teammates = Object.values(room.players).filter((player) => player.team === self.team);
    const snapshots = await Promise.all(teammates.map((player) => get(ref(realtimeDb, `${PRIVATE_PATH}/${activeRoom}/${player.uid}`))));
    return Object.fromEntries(teammates.map((player, index) => [player.uid, snapshots[index].val() || {}]));
  },
  requestRematch,
  getRoomCode: () => activeRoom,
  emit
};

function setLobbyMessage(message, isError = false) {
  const output = document.getElementById('bs-online-message');
  if (!output) return;
  output.textContent = message;
  output.className = `mt-2 min-h-4 text-xs ${isError ? 'text-rose-300' : 'text-slate-300'}`;
}

function displayRoom({ code, room, uid }) {
  const maxPlayers = room.mode === 'teams' ? 4 : 2;
  const playersBySeat = room.players || {};
  const players = Object.values(playersBySeat).sort((a, b) => a.seat - b.seat);
  const mine = players.find((player) => player.uid === uid);
  const isHost = room.hostUid === uid;
  const seatRows = Array.from({ length: maxPlayers }, (_, index) => {
    const seat = index + 1;
    const player = playersBySeat[`seat${seat}`];
    const team = player?.team || (seat % 2 ? 1 : 2);
    let teamControl = '';
    if (player && room.status === 'lobby' && isHost) {
      teamControl = `<label class="ml-auto flex items-center gap-2 text-[11px] text-slate-300">TEAM <select data-seat-team="${seat}" class="rounded border border-slate-600 bg-slate-950 px-2 py-1 text-white"><option value="1" ${team === 1 ? 'selected' : ''}>1</option><option value="2" ${team === 2 ? 'selected' : ''}>2</option></select></label>`;
    } else if (room.mode === 'teams' || player) {
      teamControl = `<span class="ml-auto rounded bg-sky-500/10 px-2 py-1 text-[11px] text-sky-200">TEAM ${team}</span>`;
    }
    return `<div class="flex min-h-10 items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-950/50 px-3 py-2"><span class="font-mono-tech text-emerald-300">${player ? '●' : '○'}</span><span class="text-sm text-slate-100">Seat ${seat}: ${player ? `${escapeText(player.name)}${player.uid === uid ? ' (you)' : ''}` : 'Waiting for player'}</span>${teamControl}</div>`;
  }).join('');

  const menuRoster = document.getElementById('bs-online-roster');
  if (menuRoster) menuRoster.innerHTML = seatRows;
  const lobbyRoster = document.getElementById('bs-lobby-roster');
  if (lobbyRoster) lobbyRoster.innerHTML = seatRows;
  const codeInput = document.getElementById('bs-online-code');
  if (codeInput) codeInput.value = code;
  const lobbyCode = document.getElementById('bs-lobby-code');
  if (lobbyCode) lobbyCode.textContent = code;

  const balanced = teamsAreBalanced(room);
  const startButton = document.getElementById('bs-lobby-start');
  if (startButton) {
    startButton.classList.toggle('hidden', !isHost || room.status !== 'lobby');
    startButton.disabled = !balanced;
  }
  const startHint = document.getElementById('bs-lobby-start-hint');
  if (startHint) {
    startHint.textContent = room.status !== 'lobby'
      ? 'Lobby closed.'
      : !balanced
        ? (players.length < maxPlayers ? `Waiting for ${maxPlayers - players.length} more player${maxPlayers - players.length === 1 ? '' : 's'}.` : 'The host must balance the teams before starting.')
        : isHost ? 'Teams are balanced. Start when everyone has joined.' : 'Waiting for the host to start fleet deployment.';
  }

  const action = room.status === 'lobby'
    ? (isHost ? 'Room created. Share the code and set teams when everyone has joined.' : 'You joined the lobby. Waiting for the host to start.')
    : room.status === 'setup'
      ? (mine?.ready ? 'Your fleet is locked. Waiting for everyone to ready up.' : 'Place your fleet on the board, then lock it in.')
      : room.status === 'playing'
        ? `Battle in progress � Round ${room.battle?.round || 1} � Team ${room.battle?.turnTeam || 1} firing.`
        : `Match complete � Team ${room.battle?.winnerTeam || '?'} wins.`;
  setLobbyMessage(`${room.mode === 'teams' ? '2v2 fleet battle' : '1v1 fleet battle'} � ${action}`);
}
function escapeText(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

document.getElementById('bs-online-create')?.addEventListener('click', async () => {
  try {
    const name = document.getElementById('bs-online-name').value;
    const mode = document.getElementById('bs-online-mode').value;
    const code = await createRoom(mode, name);
    setLobbyMessage(`Room ${code} created. Share the code and wait for players to join.`);
  } catch (error) {
    setLobbyMessage(error.message || 'Could not create a room.', true);
  }
});

document.getElementById('bs-online-join')?.addEventListener('click', async () => {
  try {
    const name = document.getElementById('bs-online-name').value;
    const code = document.getElementById('bs-online-code').value;
    await joinRoom(code, name);
    setLobbyMessage(`Joined room ${code.toUpperCase()}. Waiting in the lobby for the host.`);
  } catch (error) {
    setLobbyMessage(error.message || 'Could not join that room.', true);
  }
});

document.getElementById('bs-lobby-roster')?.addEventListener('change', async (event) => {
  const selector = event.target.closest('[data-seat-team]');
  if (!selector) return;
  try {
    await setPlayerTeam(Number(selector.dataset.seatTeam), Number(selector.value));
  } catch (error) {
    setLobbyMessage(error.message || 'Could not change that team.', true);
  }
});

document.getElementById('bs-lobby-start')?.addEventListener('click', async () => {
  const button = document.getElementById('bs-lobby-start');
  button.disabled = true;
  try {
    await startLobbyGame();
  } catch (error) {
    setLobbyMessage(error.message || 'Could not start the game.', true);
    button.disabled = false;
  }
});

document.getElementById('bs-online-code')?.addEventListener('input', (event) => {
  event.currentTarget.value = event.currentTarget.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
});

window.addEventListener('battleships:room-update', (event) => displayRoom(event.detail));
window.addEventListener('battleships:room-error', (event) => setLobbyMessage(event.detail?.message || 'Online room error.', true));
