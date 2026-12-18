import { get, onValue, ref, runTransaction } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { onAuthStateChanged, signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { auth, firebaseReady, realtimeDb } from '../../firebase.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let uid = null;
let roomCode = null;
let roomListener = null;
let playerColor = null;
let lastSeenMoveCount = 0;
let submitting = false;
let roomIsPlaying = false;
let currentTurnUid = null;

function status(message, error = false) { window.setChessOnlineStatus?.(message, error); }
function normalizeName(value) { return String(value || 'Player').trim().slice(0, 20) || 'Player'; }
function randomCode() { return Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join(''); }
function roomRef(code = roomCode) { return ref(realtimeDb, `chessRooms/${code}`); }

async function ensureSignedIn() {
  if (!firebaseReady || !auth || !realtimeDb) throw new Error('Firebase is not configured for online play.');
  if (auth.currentUser) { uid = auth.currentUser.uid; return uid; }
  const credential = await signInAnonymously(auth);
  uid = credential.user.uid;
  return uid;
}

function watchRoom(code) {
  if (roomListener) roomListener();
  roomCode = code;
  roomListener = onValue(roomRef(code), snapshot => {
    if (!snapshot.exists()) { status('Room was closed or does not exist.', true); return; }
    const room = snapshot.val();
    const isHost = room.hostUid === uid;
    playerColor = isHost ? 'w' : 'b';
    const names = `${room.hostName || 'White'} vs ${room.guestName || 'Waiting…'}`;
    document.getElementById('mode-pill').textContent = `ONLINE · ${code}`;
    if (room.status === 'waiting') { status(`Room ${code} created. Share the code; waiting for an opponent.`); return; }
    status(`${names} · You play ${playerColor === 'w' ? 'White' : 'Black'}.`);
    const moves = room.moves || {};
    const count = Number(room.moveCount || 0);
    currentTurnUid = room.currentTurnUid || null;
    roomIsPlaying = room.status === 'playing';
    window.refreshChessOnlineHud?.();
    for (let index = lastSeenMoveCount; index < count; index++) {
      const move = moves[index];
      if (move && move.uid !== uid) window.applyOnlineChessMove?.(move.uci);
    }
    lastSeenMoveCount = count;
    if (room.status === 'finished') window.finishOnlineChess?.();
  }, error => status(`Realtime Database error: ${error.message}`, true));
}

window.chessOnlineIsMyTurn = () => Boolean(uid && playerColor && roomIsPlaying && currentTurnUid === uid);

async function createRoom(name) {
  try {
    await ensureSignedIn();
    const hostName = normalizeName(name);
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = randomCode();
      const variant = window.getChessOnlineVariant?.() === 'ATOMIC' ? 'ATOMIC' : 'STANDARD';
      const target = ref(realtimeDb, `chessRooms/${code}`);
      const result = await runTransaction(target, current => current || {
        hostUid: uid, hostName, variant, guestUid: null, guestName: null, status: 'waiting',
        currentTurnUid: uid, moveCount: 0, moves: null, createdAt: Date.now(), updatedAt: Date.now()
      }, { applyLocally: false });
      if (result.committed && result.snapshot.val()?.hostUid === uid) {
        lastSeenMoveCount = 0; currentTurnUid = uid; roomIsPlaying = false;
        document.getElementById('online-code').value = code;
        watchRoom(code);
        window.startOnlineChess?.('host', code, 'w', variant);
        status(`Room ${code} created. Share the code; waiting for an opponent.`);
        return;
      }
    }
    throw new Error('Could not reserve a room code. Please try again.');
  } catch (error) { console.error('Create chess room failed:', error); status(error.message || 'Could not create room.', true); }
}

async function joinRoom(name, inputCode) {
  try {
    await ensureSignedIn();
    const code = String(inputCode || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(code)) throw new Error('Enter a valid 8-character room code.');
    const guestName = normalizeName(name);
    const existingSnapshot = await get(roomRef(code));
    if (!existingSnapshot.exists()) throw new Error('Room not found. Check the 8-character code and try again.');
    const existingRoom = existingSnapshot.val();
    if (existingRoom.status !== 'waiting') throw new Error(`This room is ${existingRoom.status || 'unavailable'} and cannot be joined.`);
    if (existingRoom.hostUid === uid) throw new Error('You cannot join your own room from the same signed-in session.');
    if (existingRoom.guestUid) throw new Error('This room already has an opponent. Ask the host to create another room.');
    let transactionAttempts = 0;
    const result = await runTransaction(roomRef(code), room => {
      transactionAttempts++;
      // get() does not always prime the SDK's transaction cache; seed only the
      // first null callback from the prefetched room, then trust retries.
      const currentRoom = room || (transactionAttempts === 1 ? existingRoom : null);
      if (!currentRoom || currentRoom.status !== 'waiting' || currentRoom.hostUid === uid || currentRoom.guestUid) return;
      currentRoom.guestUid = uid; currentRoom.guestName = guestName; currentRoom.status = 'playing';
      currentRoom.currentTurnUid = currentRoom.hostUid; currentRoom.updatedAt = Date.now();
      return currentRoom;
    }, { applyLocally: false });
    if (!result.committed) throw new Error('Room changed while joining. The host may have closed it or another player joined first.');
    lastSeenMoveCount = Number(result.snapshot.val()?.moveCount || 0);
    currentTurnUid = result.snapshot.val()?.currentTurnUid || null;
    roomIsPlaying = true;
    document.getElementById('online-code').value = code;
    watchRoom(code);
    const variant = result.snapshot.val()?.variant === 'ATOMIC' ? 'ATOMIC' : 'STANDARD';
    window.startOnlineChess?.('guest', code, 'b', variant);
  } catch (error) { console.error('Join chess room failed:', error); status(error.message || 'Could not join room.', true); }
}

async function submitMove(uci) {
  if (!roomCode || !uid || submitting || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return;
  submitting = true;
  try {
    const result = await runTransaction(roomRef(), room => {
      if (!room || room.status !== 'playing' || room.currentTurnUid !== uid) return;
      const index = Number(room.moveCount || 0);
      room.moves = room.moves || {};
      room.moves[index] = { uid, uci, createdAt: Date.now() };
      room.moveCount = index + 1;
      room.currentTurnUid = room.hostUid === uid ? room.guestUid : room.hostUid;
      room.updatedAt = Date.now();
      return room;
    }, { applyLocally: false });
    if (!result.committed) status('Move was not synced. Wait for your turn and try again.', true);
  } catch (error) { console.error('Chess move sync failed:', error); status(`Move sync failed: ${error.message}`, true); }
  finally { submitting = false; }
}

window.chessOnlineCreateRoom = createRoom;
window.chessOnlineJoinRoom = joinRoom;
window.chessOnlineSubmitMove = submitMove;

if (!firebaseReady) status('Firebase is not configured for online play.', true);
else onAuthStateChanged(auth, user => { uid = user?.uid || null; });
