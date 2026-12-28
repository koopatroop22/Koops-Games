import { signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { get, onValue, onDisconnect, ref, runTransaction, set, update } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { auth, firebaseReady, realtimeDb } from '../../firebase.js';

const ROOM_PATH = 'battleshipsRooms';
const PRIVATE_PATH = 'battleshipsPrivate';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let activeRoom = null;
let unsubscribe = null;
let disconnectAction = null;
let listeningConnection = null;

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
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  return auth.currentUser;
}

function roomRef(code) {
  return ref(realtimeDb, `${ROOM_PATH}/${code}`);
}

function ownSeat(room, uid) {
  return Object.values(room?.players || {}).find((player) => player?.uid === uid);
}

function lobbyExitRef(code, room, uid) {
  const player = ownSeat(room, uid);
  if (!player || room.status !== 'lobby') return null;
  return room.hostUid === uid ? roomRef(code) : ref(realtimeDb, `${ROOM_PATH}/${code}/players/seat${player.seat}`);
}

async function stopListening() {
  unsubscribe?.();
  unsubscribe = null;
  listeningConnection?.();
  listeningConnection = null;
  const action = disconnectAction;
  disconnectAction = null;
  if (action) await action.cancel().catch(() => {});
  window.__battleshipsOnlineRoom = null;
}

async function listenToRoom(code) {
  await stopListening();
  activeRoom = code;
  const uid = auth.currentUser?.uid;
  unsubscribe = onValue(roomRef(code), (snapshot) => {
    if (activeRoom !== code) return;
    const room = snapshot.val();
    if (!room || !ownSeat(room, uid)) {
      activeRoom = null;
      void stopListening();
      emit('room-closed', { code, message: 'This lobby has closed or your seat is no longer available.' });
      return;
    }
    window.__battleshipsOnlineRoom = room;
    emit('room-update', { code, room, uid });
    if (room.status !== 'lobby' && disconnectAction) {
      const action = disconnectAction;
      disconnectAction = null;
      void action.cancel().catch(() => {});
    }
    if (room.status === 'setup' && Object.values(room.players || {}).every((player) => player.ready)) {
      void maybeStartBattle(code).catch((error) => emit('room-error', { message: error.message }));
    }
    void resolveLockedRound(code, room).catch((error) => emit('room-error', { message: error.message }));
  }, (error) => emit('room-error', { message: error.message }));
  // Register again on reconnect; Firebase rechecks lobby permissions when the connection is lost.
  listeningConnection = onValue(ref(realtimeDb, '.info/connected'), async (snapshot) => {
    if (snapshot.val() !== true || activeRoom !== code) return;
    try {
      const room = (await get(roomRef(code))).val();
      if (activeRoom !== code) return;
      const target = lobbyExitRef(code, room || {}, uid);
      if (target) {
        disconnectAction = onDisconnect(target);
        await disconnectAction.remove();
      }
    } catch (error) {
      emit('room-error', { message: error.message });
    }
  });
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
  if (!room) throw new Error('Room not found. Check the room code.');
  const existing = ownSeat(room, user.uid);
  if (existing) {
    if (room.status === 'lobby' && room.hostUid === user.uid) throw new Error('You are already the host. Use a separate browser profile to join as another player.');
    assignedSeat = existing.seat;
  } else if (room.status !== 'lobby') {
    throw new Error('The host has already started the match.');
  }
  const maxPlayers = room.mode === 'teams' ? 4 : 2;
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
    try {
      const result = await runTransaction(seatRef, (current) => current === null ? proposed : undefined, { applyLocally: false });
      if (result.committed && result.snapshot.val()?.uid === user.uid) assignedSeat = seat;
    } catch (error) {
      // Another client may have taken this seat between the lookup and transaction.
      const latest = (await get(roomRef(code))).val();
      if (latest?.status !== 'lobby') throw new Error('The lobby closed before you could join.');
      const existingSeat = ownSeat(latest, user.uid);
      if (existingSeat) assignedSeat = existingSeat.seat;
      else if (!latest.players?.[`seat${seat}`]) throw error;
    }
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
  const teammates = Object.values(room.players || {}).filter((entry) => entry.uid !== user.uid && entry.team === player.team);
  if (teammates.some((entry) => entry.seat < player.seat && !entry.ready)) {
    throw new Error('Wait for your teammate to lock their fleet first, then confirm yours.');
  }
  const occupied = new Set();
  for (const teammate of teammates.filter((entry) => entry.ready)) {
    const fleet = (await get(ref(realtimeDb, `${PRIVATE_PATH}/${activeRoom}/${teammate.uid}`))).val();
    for (const ship of fleet?.ships || []) for (const cell of ship.cells || []) occupied.add(`${cell.row},${cell.col}`);
  }
  if (ships.some((ship) => ship.cells.some((cell) => occupied.has(`${cell.row},${cell.col}`)))) {
    throw new Error('Your fleet overlaps your teammate’s fleet. Reposition the overlapping ships.');
  }
  await set(ref(realtimeDb, `${PRIVATE_PATH}/${activeRoom}/${user.uid}`), {
    ships: ships.map(({ id, name, hullCode, length, color, accent, row, col, orientation, cells }) => ({
      id: `seat${player.seat}_${id}`, name, hullCode, length, color, accent, row, col, orientation, cells
    })),
    updatedAt: Date.now()
  });
  await update(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/players/seat${player.seat}`), { ready: true });
  await maybeStartBattle(activeRoom).catch((error) => emit('room-error', { message: error.message }));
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
  // Firebase rules atomically verify that the lobby is still balanced and that the caller is the host.
  await set(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/status`), 'setup');
}

async function maybeStartBattle(code) {
  const room = (await get(roomRef(code))).val();
  if (!room || room.status !== 'setup' || !teamsAreBalanced(room) || Object.values(room.players).some((player) => !player.ready)) return;
  try {
    await set(ref(realtimeDb, `${ROOM_PATH}/${code}/status`), 'playing');
  } catch (error) {
    const latest = (await get(roomRef(code))).val();
    if (!latest || (latest.status !== 'playing' && latest.status !== 'finished')) throw error;
  }
}

async function lockShot(row, col) {
  if (!activeRoom) throw new Error('Join a room before firing.');
  const user = await ensureSignedIn();
  const initialRoom = (await get(roomRef(activeRoom))).val();
  const gridSize = initialRoom?.mode === 'teams' ? 14 : 10;
  if (initialRoom?.status !== 'playing') throw new Error('The battle is not active.');
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= gridSize || col >= gridSize) throw new Error('Select a valid grid square.');
  let attempts = 0;
  const result = await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/battle`), (current) => {
    attempts++;
    const battle = current || (attempts === 1 ? structuredClone(initialRoom.battle) : null);
    const player = ownSeat(initialRoom, user.uid);
    if (!battle || !player || battle.winnerTeam || player.team !== battle.turnTeam || battle.resolvingBy) return;
    if (battle.bonusUids?.length && !battle.bonusUids.includes(user.uid)) return;
    if (battle.lockedShots?.[user.uid]) return;
    if ((battle.history || []).some((shot) => shot.targetTeam === (player.team === 1 ? 2 : 1) && shot.row === row && shot.col === col)) return;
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
  let attempts = 0;
  const claim = await runTransaction(battleRef, (value) => {
    attempts++;
    const current = value || (attempts === 1 ? structuredClone(battle) : null);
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
  await update(ref(realtimeDb, `${ROOM_PATH}/${activeRoom}/battle/rematch`), { [user.uid]: true });
  const snapshot = await get(roomRef(activeRoom));
  const room = snapshot.val();
  const roster = Object.values(room?.players || {});
  if (roster.length && roster.every((entry) => room.battle?.rematch?.[entry.uid])) {
    const resetBattle = {
      round: 1,
      turnTeam: 1,
      bonusUids: [],
      lockedShots: {},
      history: [],
      winnerTeam: null,
      rematch: {}
    };
    const latest = (await get(roomRef(activeRoom))).val();
    if (latest.status !== 'finished') return;
    const reset = { status: 'setup', updatedAt: Date.now(), battle: resetBattle };
    for (const entry of roster) reset[`players/seat${entry.seat}/ready`] = false;
    try {
      await update(roomRef(activeRoom), reset);
    } catch (error) {
      if ((await get(roomRef(activeRoom))).val()?.status !== 'setup') throw error;
    }
  }
}

async function leaveRoom() {
  const code = activeRoom;
  if (!code) return;
  const user = await ensureSignedIn();
  const room = (await get(roomRef(code))).val();
  const target = lobbyExitRef(code, room || {}, user.uid);
  if (target) await set(target, null);
  activeRoom = null;
  await stopListening();
}

window.BattleshipsOnline = {
  createRoom,
  joinRoom,
  setPlayerTeam,
  startLobbyGame,
  leaveRoom,
  setFleet,
  lockShot,
  readTeamFleets: async (snapshotRoom) => {
    if (!activeRoom || !auth.currentUser) return {};
    const code = activeRoom;
    const room = snapshotRoom || (await get(roomRef(code))).val();
    const self = Object.values(room?.players || {}).find((player) => player.uid === auth.currentUser.uid);
    if (!self) return {};
    const teammates = Object.values(room.players).filter((player) => player.team === self.team && player.ready);
    const snapshots = await Promise.all(teammates.map((player) => get(ref(realtimeDb, `${PRIVATE_PATH}/${code}/${player.uid}`))));
    return Object.fromEntries(teammates.map((player, index) => [player.uid, snapshots[index].val() || {}]));
  },
  requestRematch,
  getRoomCode: () => activeRoom,
  emit
};

function setLobbyMessage(message, isError = false) {
  for (const id of ['bs-online-message', 'bs-lobby-message']) {
    const output = document.getElementById(id);
    if (!output) continue;
    output.textContent = message;
    output.className = `mt-2 min-h-4 text-xs ${isError ? 'text-rose-300' : 'text-slate-300'}`;
  }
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
    if (player && room.status === 'lobby' && isHost && room.mode === 'teams') {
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
