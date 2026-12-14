// Point & Click 2D Game Controller for EldenCripto
// 8 Distinct Ciphers + 8 Environments + Spy Guard Stealth/Takedown + 4 Music Tracks
(() => {
  const $ = id => document.getElementById(id);

  const esc = s => s.replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

  const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const cc = (s, k) => s.replace(/[A-Z]/g, c => AL[(AL.indexOf(c) + k + 260) % 26]);
  const atbash = s => s.replace(/[A-Z]/g, c => AL[25 - AL.indexOf(c)]);

  function vigenere(text, key, decrypt) {
    const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
    if (!cleanKey) return text;
    let ki = 0;
    return text.replace(/[A-Z]/g, c => {
      const shift = AL.indexOf(cleanKey[ki % cleanKey.length]);
      ki++;
      return AL[(AL.indexOf(c) + (decrypt ? -shift : shift) + 260) % 26];
    });
  }

  function modPow(base, exp, mod) {
    let res = 1;
    base = base % mod;
    while (exp > 0) {
      if (exp % 2 === 1) res = (res * base) % mod;
      exp = Math.floor(exp / 2);
      base = (base * base) % mod;
    }
    return res;
  }

  function H(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
  }

  const sh = a => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Run-specific Blue Prince Master Variables
  let runShift = 7;
  let runVigKey = 'RUNA';
  let runRsaPin = 14;

  // Game state
  let P = 'Agente';
  let lvl = 0;
  let maxUnlocked = 0;
  let solvedRooms = new Set();
  let roomGuardState = {}; // { [lvl]: 'active' | 'stunned' | 'killed' }
  let hp = 100;
  let t = 0;
  let tmax = 1;
  let solved = false;
  let over = false;
  let activeScreen = 's-start';
  let discoveredClues = {};

  // Story mode state
  let storyMode = false;
  let trainingMode = false;
  let trainIdx = 0;
  let roomStoryLocks = {};

  const MALAKOR_LINES = [
    'Malakor: "Bem-vindo ao meu labirinto, agente. Você nunca decifrará os servidores a tempo!"',
    'Malakor: "Nada mal... mas na Biblioteca Rúnica dobrei os selos de proteção. Tente acompanhar!"',
    'Malakor: "A Ponte de Dados está cheia de travas extras. Cada passo errado chama meus sentinelas."',
    'Malakor: "No Laboratório XOR você precisará mais que sorte. Minhas chaves mudam a cada câmara!"',
    'Malakor: "O Relógio Vigenère já está contando contra você. Desista e entregue o Grimório!"',
    'Malakor: "Quase no elevador? Impossível! Ativei três bloqueios criptográficos nesta torre!"',
    'Malakor: "Você chegou ao Poço RSA... mas minhas equações modulares serão seu túmulo!"',
    'Malakor: "Não! O Heliporto! Quebre meus últimos 3 selos e enfrente o Selo Mestre se for capaz!"'
  ];

  function generateStoryLocks(levelIndex) {
    // Escala de complexidade por fase:
    // Fases 1-2: 1 trava extra (+ terminal = 2 enigmas)
    // Fases 3-5: 2 travas extras (+ terminal = 3 enigmas)
    // Fases 6-8: 3 travas extras (+ terminal = 4 enigmas)
    const count = levelIndex < 2 ? 1 : levelIndex < 5 ? 2 : 3;
    const locks = [];
    const MORSE_MAP = {
      A: '·−', B: '−···', C: '−·−·', D: '−··', E: '·', F: '··−·',
      G: '−−·', H: '····', I: '··', J: '·−−−', K: '−·−', L: '·−··',
      M: '−−', N: '−·', O: '−−−', P: '·−−·', Q: '−−·−', R: '·−·',
      S: '···', T: '−', U: '··−', V: '···−', W: '·−−', X: '−··−',
      Y: '−·−−', Z: '−−··'
    };

    for (let i = 0; i < count; i++) {
      const tier = levelIndex + i;
      if (tier % 4 === 0) {
        const words = ['LUZ', 'SOL', 'CHAVE', 'PORTA', 'FUGA'];
        const plain = words[(levelIndex + i) % words.length];
        const shift = 2 + (levelIndex % 5) + i;
        locks.push({
          unlocked: false,
          title: `Trava de Malakor #${i + 1} (César +${shift})`,
          story: `Desfaça o deslocamento de <b>-${shift}</b> posições no alfabeto para desativar esta trava.`,
          cipher: caesar(plain, shift),
          extra: `Alfabeto: A B C D E F G H I J K L M N O P Q R S T U V W X Y Z`,
          answer: plain,
          hint: `Volte ${shift} letras para trás no alfabeto.`
        });
      } else if (tier % 4 === 1) {
        const words = ['REDE', 'VIDA', 'ELDO', 'RUNA', 'ALVO'];
        const plain = words[(levelIndex + i) % words.length];
        locks.push({
          unlocked: false,
          title: `Trava de Malakor #${i + 1} (Atbash)`,
          story: `Espelhe as letras (A⇄Z, B⇄Y, C⇄X...) para destravar o painel.`,
          cipher: atbash(plain),
          extra: `A⇄Z B⇄Y C⇄X D⇄W E⇄V F⇄U G⇄T H⇄S I⇄R J⇄Q K⇄P L⇄O M⇄N`,
          answer: plain,
          hint: `Use o espelho simétrico A⇄Z.`
        });
      } else if (tier % 4 === 2) {
        const words = ['ABRIR', 'NOITE', 'LIVRE', 'SALVO'];
        const plain = words[(levelIndex + i) % words.length];
        const morse = plain.split('').map(c => MORSE_MAP[c]).join('   ');
        locks.push({
          unlocked: false,
          title: `Trava de Malakor #${i + 1} (Código Morse)`,
          story: `Decifre o sinal Morse interceptado na trava de Malakor.`,
          cipher: morse,
          extra: Object.entries(MORSE_MAP).filter(([k]) => plain.includes(k) || 'AEIOURSTLN'.includes(k)).map(([k, v]) => `${k}:${v}`).join(' · '),
          answer: plain,
          hint: `Cada letra está separada por espaço.`
        });
      } else {
        const words = ['FUGA', 'SELO', 'CODEX', 'PORTAL'];
        const plain = words[(levelIndex + i) % words.length];
        const nums = plain.split('').map(c => AL.indexOf(c) + 1).join(' - ');
        locks.push({
          unlocked: false,
          title: `Trava de Malakor #${i + 1} (Código A1Z26)`,
          story: `Cada número representa a posição da letra no alfabeto (1=A, 2=B, 3=C ... 26=Z).`,
          cipher: nums,
          extra: `1=A 2=B 3=C 4=D 5=E 6=F 7=G 8=H 9=I 10=J 11=K 12=L 13=M 14=N 15=O 16=P 17=Q 18=R 19=S 20=T 21=U 22=V 23=W 24=X 25=Y 26=Z`,
          answer: plain,
          hint: `Converta cada número na letra correspondente.`
        });
      }
    }
    return locks;
  }

  function openStoryLock(lockIndex) {
    const locks = roomStoryLocks[lvl] || [];
    const lk = locks[lockIndex];
    if (!lk) return;
    if (lk.unlocked) {
      say(`<em>${P}</em>: "Esta trava de Malakor (#${lockIndex + 1}) já foi desativada."`);
      return;
    }
    $('modal-title').textContent = lk.title;
    $('ms').innerHTML = lk.story;
    $('pk').innerHTML = `<span class="mono">SINAL INTERCEPTADO</span><div class="cipher">${lk.cipher}</div><div class="man" style="font-size:.8rem">${lk.extra}</div>`;
    $('tool').innerHTML = `
      <div class="row">
        <input type="text" id="sl-in" placeholder="Digite o código..." autocomplete="off" style="text-transform:uppercase">
        <button type="button" class="rn" id="sl-ok">DESATIVAR TRAVA</button>
      </div>`;
    const submit = () => {
      if ($('sl-in').value.trim().toUpperCase() === lk.answer) {
        lk.unlocked = true;
        EldenScene.setState({ storyLocks: locks });
        EldenAudio.sOk();
        closeModal('puzzle-modal');
        const rem = locks.filter(x => !x.unlocked).length;
        if (rem === 0) {
          say(`<b>[MALAKOR]</b>: "Impossível! Você desativou todas as minhas travas desta câmara! Mas o terminal principal ainda vai te deter!"`);
          fb('ok', 'Todas as travas da sala foram desativadas! Terminal Principal liberado!');
        } else {
          say(`<em>${P}</em>: "Trava #${lockIndex + 1} desativada! Restam <b>${rem}</b> trava(s) nesta sala."`);
          fb('ok', `Trava #${lockIndex + 1} desativada! (${rem} restante(s))`);
        }
      } else {
        lose('Código incorreto na trava de Malakor! ' + lk.hint);
      }
    };
    $('sl-ok').onclick = submit;
    $('sl-in').onkeydown = e => { if (e.key === 'Enter') submit(); };
    openModal('puzzle-modal');
  }

  // Speedrun mode state
  const SR_PB_KEY = 'eldenCripto_speedrun_pb_v1';
  let speedrunMode = false;
  let srStartTime = 0;
  let srChamberStart = 0;
  let srEndTime = 0;
  let srSplits = [];

  function loadSpeedrunPB() {
    try {
      const raw = localStorage.getItem(SR_PB_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.totalMs === 'number' ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveSpeedrunPB(pb) {
    try {
      localStorage.setItem(SR_PB_KEY, JSON.stringify(pb));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  let srPb = loadSpeedrunPB();

  function formatTimeMs(ms) {
    const clamped = Math.max(0, Math.floor(ms));
    const millis = clamped % 1000;
    const totalSec = Math.floor(clamped / 1000);
    const sec = totalSec % 60;
    const totalMin = Math.floor(totalSec / 60);
    const min = totalMin % 60;
    const hr = Math.floor(totalMin / 60);
    const base = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
    return hr > 0 ? `${hr}:${base}` : base;
  }

  function formatDeltaMs(deltaMs) {
    const sign = deltaMs <= 0 ? '-' : '+';
    return `${sign}${(Math.abs(deltaMs) / 1000).toFixed(2)}s`;
  }

  function updateStartPbDisplay() {
    const el = $('start-pb');
    if (!el) return;
    if (srPb) {
      el.innerHTML = `🏆 Recorde Pessoal (PB): <b>${formatTimeMs(srPb.totalMs)}</b> — ${esc(srPb.agent || 'Agente')}<br><small style="color:var(--txt);opacity:.8">Cronômetro preciso, splits das 8 câmaras, sem prólogo, sem dicas, [R] reinicia.</small>`;
    } else {
      el.innerHTML = `<small style="color:var(--txt);opacity:.8">Cronômetro preciso, splits das 8 câmaras, sem prólogo, sem dicas, [R] reinicia.</small>`;
    }
  }

  function updateSpeedrunHud(now) {
    if (!speedrunMode || srStartTime <= 0) return;
    const totalMs = now - srStartTime;
    const splitMs = now - srChamberStart;
    $('sr-total').textContent = formatTimeMs(totalMs);
    $('sr-split').textContent = `Sala: ${formatTimeMs(splitMs)}`;

    const deltaEl = $('sr-delta');
    const pbSplit = srPb && Array.isArray(srPb.splits) ? srPb.splits[lvl] : null;
    if (typeof pbSplit === 'number') {
      const delta = totalMs - pbSplit;
      deltaEl.textContent = `vs PB: ${formatDeltaMs(delta)}`;
      deltaEl.className = 'sr-delta ' + (delta <= 0 ? 'ahead' : 'behind');
    } else if (srPb) {
      deltaEl.textContent = `PB: ${formatTimeMs(srPb.totalMs)}`;
      deltaEl.className = 'sr-delta';
    } else {
      deltaEl.textContent = 'PB: --:--.---';
      deltaEl.className = 'sr-delta';
    }
  }

  function renderSpeedrunResults(completed, isNewPb, totalMs) {
    const box = $('sr-results');
    const againBtn = $('btn-sr-again');
    if (!speedrunMode) {
      box.classList.remove('on');
      box.innerHTML = '';
      againBtn.style.display = 'none';
      return;
    }

    againBtn.style.display = 'inline-block';
    const badgeHtml = completed
      ? (isNewPb
          ? `<div class="sr-badge">🏆 NOVO RECORDE PESSOAL! ${formatTimeMs(totalMs)}</div>`
          : `<div class="sr-badge" style="border-color:var(--gold);color:var(--gold2);background:#1b150c">⏱ TEMPO FINAL: ${formatTimeMs(totalMs)} (PB: ${formatTimeMs(srPb.totalMs)})</div>`)
      : `<div class="sr-badge" style="border-color:var(--blood);color:#ff9b8e;background:#26100e">✖ RUN ENCERRADA (DNF) — ${formatTimeMs(totalMs)}</div>`;

    const rows = L.map((room, i) => {
      const sp = srSplits[i];
      const pbCum = srPb && Array.isArray(srPb.splits) ? srPb.splits[i] : null;
      if (!sp) {
        return `<tr><td>${i + 1}. ${esc(room.short)}</td><td class="num">--</td><td class="num">--</td><td class="num">--</td></tr>`;
      }
      let deltaHtml = '--';
      if (typeof pbCum === 'number') {
        const d = sp.totalMs - pbCum;
        const cls = d <= 0 ? 'style="color:var(--ok)"' : 'style="color:var(--blood)"';
        deltaHtml = `<span ${cls}>${formatDeltaMs(d)}</span>`;
      }
      return `<tr><td>${i + 1}. ${esc(room.short)}</td><td class="num">${formatTimeMs(sp.splitMs)}</td><td class="num">${formatTimeMs(sp.totalMs)}</td><td class="num">${deltaHtml}</td></tr>`;
    }).join('');

    box.innerHTML = `${badgeHtml}
      <table class="sr-table">
        <thead><tr><th>Câmara</th><th class="num">Sala</th><th class="num">Total</th><th class="num">vs PB</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    box.classList.add('on');
  }

  const CLUE_DEFS = {
    clue_s1: {
      room: 'Câmara 1: Sala dos Servidores',
      title: 'Quadro de Turnos',
      text: () => `Registro da Guarda: o deslocamento desta câmara é <b>S = ${runShift}</b>. Guarde este número para o Selo Final.`
    },
    clue_s2: {
      room: 'Câmara 2: Biblioteca Rúnica',
      title: 'Selo do Arquiteto',
      text: () => `Gravado em bronze: "No Espelho Atbash, A⇄Z. O primeiro dígito do PIN RSA futuro é <b>${Math.floor(runRsaPin / 10)}</b>."`
    },
    clue_s3: {
      room: 'Câmara 3: Ponte de Dados',
      title: 'Caixa de Fusíveis',
      text: () => `Etiqueta técnica: <code>0101 ⊕ 0011 = 0110</code>. Bits iguais = 0; bits diferentes = 1.`
    },
    clue_s4: {
      room: 'Câmara 4: Laboratório XOR',
      title: 'Nota Rasgada',
      text: () => `Anotação do Agente K: "A palavra-chave dos cilindros de Vigenère na Câmara 5 é <b>${runVigKey}</b>."`
    },
    clue_s5: {
      room: 'Câmara 5: Câmara do Relógio',
      title: 'Inscrição Antiga',
      text: () => `Fórmula do Selo Mestre: <code>[DESLOCAMENTO_SALA1]-[CHAVE_VIGENERE]-[PIN_RSA]</code>.`
    }
  };

  const canvas = $('game-canvas');
  const ctx = canvas.getContext('2d');
  const aimCanvas = $('aim-canvas');
  const aimCtx = aimCanvas.getContext('2d');
  let lastTs = performance.now();

  // QTE & Takedown Minigame state
  let qteTimer = null;
  let qteLeft = 0;
  const QTE_MAX = 3.5;

  let tdState = {
    active: false,
    mode: 'stun', // 'stun' | 'kill'
    ambush: false,
    timeLeft: 7,
    maxTime: 7,
    mouseX: 480,
    mouseY: 220,
    targetX: 480,
    targetY: 195,
    ringRadius: 65,
    elapsed: 0
  };

  function frameLoop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (activeScreen === 's-game') {
      EldenScene.setState({ guardAlert: tmax > 0 ? 1 - (t / tmax) : 0 });
      EldenScene.update(dt);
      EldenScene.render(ctx, ts / 1000);
    } else if (activeScreen === 's-takedown' && tdState.active) {
      updateTakedown(dt);
      renderTakedown(ts / 1000);
    }
    if (speedrunMode && !over && srStartTime > 0 && (activeScreen === 's-game' || activeScreen === 's-takedown')) {
      updateSpeedrunHud(performance.now());
    }
    requestAnimationFrame(frameLoop);
  }
  requestAnimationFrame(frameLoop);

  function show(id) {
    activeScreen = id;
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  }

  function say(text) {
    $('dialogue').innerHTML = text;
  }

  function fb(c, m, l) {
    const html = m + (l ? `<small>Lição aprendida: ${l}</small>` : '');
    ['fb', 'modal-fb'].forEach(id => {
      const el = $(id);
      if (!el) return;
      el.className = c ? 'fb ' + c : 'fb';
      el.innerHTML = c ? html : '';
    });
  }

  function setHp() {
    $('hp').textContent = hp;
    $('hpb').style.width = hp + '%';
    $('hpb').style.background = hp > 50 ? 'var(--ok)' : hp > 25 ? 'var(--gold)' : 'var(--blood)';
  }

  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }
  function closeAllModals() {
    ['puzzle-modal', 'grimorio-modal', 'notebook-modal', 'map-modal', 'guard-modal', 'train-modal'].forEach(closeModal);
  }

  function openPuzzleIfClear() {
    if (EldenScene.getGuardStatus() === 'active') {
      EldenAudio.sAlert();
      say(`<em>${P}</em>: "Há um guarda patrulhando esta câmara! Clique nele para <b>atordoar</b> ou <b>eliminar</b> silenciosamente antes de usar o terminal."`);
      fb('err', 'Guarda ativo na sala! Neutralize o sentinela primeiro.');
      return;
    }
    if (storyMode) {
      const locks = roomStoryLocks[lvl] || [];
      const remaining = locks.filter(x => !x.unlocked).length;
      if (remaining > 0) {
        EldenAudio.sAlert();
        say(`<b>[BLOQUEIO DE MALAKOR]</b>: "O terminal principal está trancado! Caminhe pela sala e desative as <b>${remaining}</b> trava(s) de Malakor primeiro."`);
        fb('err', `Desative as ${remaining} trava(s) da sala antes do Terminal Principal!`);
        return;
      }
    }
    const v = L[lvl];
    $('modal-title').textContent = v.title;
    $('ms').innerHTML = v.story.replace(/\[N\]/g, P);
    if (!solved) v.setup();
    openModal('puzzle-modal');
  }

  function updateClueCount() {
    $('clue-count').textContent = Object.keys(discoveredClues).length;
  }

  function discoverClue(clueId) {
    const def = CLUE_DEFS[clueId];
    if (!def) return;
    const isNew = !discoveredClues[clueId];
    discoveredClues[clueId] = true;
    EldenScene.setState({ discoveredClues: { ...discoveredClues } });
    updateClueCount();
    if (isNew) EldenAudio.sClue();
    say(`<b>[PISTA ANOTADA: ${def.title}]</b> ${def.text()}`);
  }

  function openNotebook() {
    const box = $('notebook-list');
    const keys = Object.keys(discoveredClues);
    if (keys.length === 0) {
      box.innerHTML = `<div class="pk">Nenhuma pista registrada ainda. Clique nas placas douradas nas câmaras 2D!</div>`;
    } else {
      box.innerHTML = keys.map(k => {
        const d = CLUE_DEFS[k];
        return `<div class="man"><b>${d.room} — ${d.title}:</b><br>${d.text()}</div>`;
      }).join('');
    }
    openModal('notebook-modal');
  }

  function openMap() {
    const grid = $('bp-grid');
    grid.innerHTML = L.map((room, i) => {
      const isSolved = solvedRooms.has(i);
      const isCur = i === lvl;
      const isUnlocked = i <= maxUnlocked;
      const cls = ['bp-room', isSolved ? 'done' : '', isCur ? 'cur' : '', !isUnlocked ? 'locked' : ''].filter(Boolean).join(' ');
      const status = isCur ? 'ATUAL' : isSolved ? 'RESOLVIDA' : isUnlocked ? 'ABERTA' : 'SELADA';
      return `<div class="${cls}" data-room="${i}"><b>${i + 1}. ${room.short}</b><br><small style="color:var(--rune)">${status}</small></div>`;
    }).join('');

    grid.querySelectorAll('.bp-room:not(.locked)').forEach(el => {
      el.onclick = () => {
        const target = +el.dataset.room;
        closeModal('map-modal');
        if (target !== lvl) {
          lvl = target;
          loadLevel();
        }
      };
    });
    openModal('map-modal');
  }

  function win(m, l) {
    if (trainingMode) {
      EldenAudio.sOk();
      fb('ok', m, l);
      $('tool').innerHTML = `
        <div class="man" style="border-color:var(--ok);background:var(--ok-bg)"><b>Treino concluído!</b> ${l || ''}</div>
        <div class="row" style="margin-top:10px">
          <button type="button" class="rn" id="tr-again">GERAR NOVO DESAFIO</button>
          <button type="button" id="tr-pick">ESCOLHER OUTRA CIFRA</button>
        </div>`;
      $('tr-again').onclick = () => startTrainingCipher(trainIdx);
      $('tr-pick').onclick = () => { closeModal('puzzle-modal'); openModal('train-modal'); };
      return;
    }
    solved = true;
    solvedRooms.add(lvl);
    maxUnlocked = Math.max(maxUnlocked, Math.min(L.length - 1, lvl + 1));
    if (speedrunMode && !srSplits[lvl]) {
      const now = performance.now();
      srSplits[lvl] = {
        room: L[lvl].short,
        splitMs: now - srChamberStart,
        totalMs: now - srStartTime
      };
    }
    EldenScene.setState({ solved: true });
    fb('ok', m, l);
    say(`<em>${P}</em>: Câmara destravada! Clique na porta aberta ou em "Próxima Câmara".`);
    $('nextb').style.display = 'inline-block';
    $('hintb').disabled = true;
    EldenAudio.sWin();
  }

  function lose(m) {
    if (trainingMode) {
      EldenAudio.sAlert();
      fb('err', m + ' (Modo Treino: sem perda de vida, tente novamente!)');
      return;
    }
    hp = Math.max(0, hp - 25);
    setHp();
    EldenAudio.sLose();
    $('s-game').classList.remove('shake');
    void $('s-game').offsetWidth;
    $('s-game').classList.add('shake');

    if (hp === 0) {
      over = true;
      closeAllModals();
      $('e-ico').textContent = 'GAME OVER';
      $('e-t').textContent = 'A rede foi comprometida';
      $('e-s').textContent = 'Os guardas da Hydra-Net capturaram ' + P;
      $('e-x').textContent = 'Mas todo grande agente aprende com a derrota. Releia o Grimório e tente outra vez.';
      if (speedrunMode) {
        srEndTime = performance.now();
        renderSpeedrunResults(false, false, srEndTime - srStartTime);
      } else {
        renderSpeedrunResults(false, false, 0);
      }
      fb('err', m + ' Integridade zerada...');
      setTimeout(() => show('s-end'), 1800);
    } else {
      fb('err', m);
    }
  }

  function hint() {
    if (solved || over || speedrunMode) return;
    hp = Math.max(10, hp - 10);
    setHp();
    fb('info', 'Dica: ' + L[lvl].hint);
  }

  function renderInventory(items) {
    const box = $('inv-list');
    box.innerHTML = '';
    const allItems = [
      { label: 'Dardo PEM', desc: 'Arma não-letal: atordoa guardas silenciosamente.' },
      { label: 'Lâmina Rúnica', desc: 'Arma furtiva: elimina sentinelas da Hydra-Net.' },
      ...items
    ];
    allItems.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'inv-item';
      btn.textContent = item.label;
      btn.title = item.desc;
      btn.onclick = () => say(`<b>[${item.label}]</b> ${item.desc}`);
      box.appendChild(btn);
    });
  }

  setInterval(() => {
    if (activeScreen !== 's-game' || solved || over) return;
    t--;
    $('tmb').style.width = Math.max(0, (t / tmax) * 100) + '%';
    if (t <= 0) {
      t = tmax;
      $('tmb').style.width = '100%';
      closeAllModals();
      EldenAudio.sAlert();
      say(`<em>${P}</em>: "Um guarda da patrulha acabou de me alcançar! Preciso abatê-lo agora ou serei capturado!"`);
      startTakedownMinigame('kill', true);
    }
  }, 1000);

  // ---------- 8 Distinct Ciphers & Environments ----------
  const L = [
    /* 1: Cifra de César */
    {
      short: 'Servidores (César)',
      title: 'Câmara 1: Sala dos Servidores (César)',
      threat: 'Guarda patrulhando o corredor! Neutralize-o antes de usar o rádio.',
      time: 120,
      guard: { x: 600, minX: 380, maxX: 720, dir: -1, speed: 52 },
      story: 'Neutralize o guarda e decifre o rádio usando a Roda de César.',
      hint: '',
      inv: [{ label: 'Roda de César', desc: 'Desloca letras de 0 a 25 posições.' }],
      setup() {
        const M = [
          'OS GUARDAS SAEM A MEIA NOITE',
          'A PORTA NORTE ABRE AO AMANHECER',
          'TROCA DE TURNO AS TRES HORAS',
          'O CORREDOR LESTE ESTA LIVRE'
        ];
        const plain = M[(Math.random() * M.length) | 0];
        const S = runShift;
        const enc = cc(plain, S);
        let cur = 0;

        L[0].hint = 'A primeira palavra tem ' + plain.split(' ')[0].length + ' letra(s). Gire até fazer sentido.';

        $('pk').innerHTML = `<span class="mono">TRANSMISSÃO CIFRADA (CÉSAR)</span><div class="cipher">${enc}</div><div class="wheel" id="wh"></div><div class="cipher" id="out" style="color:var(--ok)"></div>`;
        $('tool').innerHTML = `<label>Deslocamento: <b id="sv">0</b></label><input type="range" id="rg" min="0" max="25" value="0"/><div class="row"><button type="button" id="bl">◀ -1</button><button type="button" id="br">+1 ▶</button></div><button type="button" class="rn" id="btn-seal">CONFIRMAR DECIFRAÇÃO</button>`;

        const draw = () => {
          $('sv').textContent = cur;
          $('rg').value = cur;
          let a = '', b = '';
          for (const c of AL) { a += c; b += cc(c, -cur); }
          $('wh').innerHTML = `<div class="a">${a.split('').join(' ')}</div><div class="b">${b.split('').join(' ')}</div>`;
          $('out').textContent = cc(enc, -cur);
        };

        $('btn-seal').onclick = () => {
          if (solved) return;
          if (cc(enc, -cur) === plain) {
            win(`Decifração confirmada: "${plain}". Chave: ${S}.`, 'Na Cifra de César a chave é o deslocamento.');
            closeModal('puzzle-modal');
          } else {
            lose('Decifração rejeitada: o texto ainda não faz sentido.');
          }
        };
        $('rg').oninput = e => { if (!solved) { cur = +e.target.value; draw(); } };
        $('bl').onclick = () => { if (!solved) { cur = (cur + 25) % 26; draw(); } };
        $('br').onclick = () => { if (!solved) { cur = (cur + 1) % 26; draw(); } };
        draw();
      }
    },

    /* 2: Cifra Atbash */
    {
      short: 'Biblioteca (Atbash)',
      title: 'Câmara 2: Biblioteca Rúnica (Atbash)',
      threat: 'Sentinela vigia o Espelho Rúnico!',
      time: 110,
      guard: { x: 560, minX: 350, maxX: 690, dir: -1, speed: 60 },
      story: 'A Tábua da Biblioteca usa a Cifra Atbash (A⇄Z, B⇄Y, C⇄X...). Use o Espelho Rúnico para decifrar a senha.',
      hint: 'Clique em ESPELHAR TEXTO e digite a frase decifrada.',
      inv: [{ label: 'Espelho Atbash', desc: 'Inverte o alfabeto (A⇄Z).' }],
      setup() {
        const phrases = ['PORTA ABERTA', 'CHAVE OCULTA', 'LUZ NA CRIPTA', 'PASSAGEM LIVRE'];
        const plain = phrases[(Math.random() * phrases.length) | 0];
        const enc = atbash(plain);

        const atbashCols = AL.split('').map((ch, idx) =>
          `<div class="atbash-col"><span class="a">${ch}</span><span class="b">${AL[25 - idx]}</span></div>`
        ).join('');
        $('pk').innerHTML = `<span class="mono">INSCRIÇÃO NA TÁBUA (ATBASH)</span><div class="cipher">${enc}</div><div class="atbash-grid">${atbashCols}</div>`;
        $('tool').innerHTML = `<input type="text" id="at-in" placeholder="Digite a frase decifrada" autocomplete="off"/><div class="row"><button type="button" id="at-mirror">ESPELHAR TEXTO</button><button type="button" class="rn" id="at-ok">CONFIRMAR SENHA</button></div><div id="at-prev" class="cipher" style="color:var(--ok);font-size:1rem"></div>`;

        $('at-mirror').onclick = () => { $('at-prev').textContent = 'Espelho: ' + atbash(enc); };
        $('at-ok').onclick = () => {
          if (solved) return;
          if ($('at-in').value.trim().toUpperCase() === plain) {
            win(`Tábua decifrada: "${plain}"!`, 'Atbash inverte o alfabeto simetricamente (A⇄Z).');
            closeModal('puzzle-modal');
          } else {
            lose('Inscrição incorreta! Confira o espelho A⇄Z.');
          }
        };
      }
    },

    /* 3: Código Morse */
    {
      short: 'Ponte (Morse)',
      title: 'Câmara 3: Ponte de Dados (Código Morse)',
      threat: 'Guarda patrulhando a ponte suspensa!',
      time: 120,
      guard: { x: 600, minX: 400, maxX: 730, dir: -1, speed: 62 },
      story: 'O terminal da ponte transmite em <b>Código Morse</b> (pontos <code>·</code> e traços <code>−</code>). Use a tabela de referência para decifrar a palavra de 5 letras.',
      hint: 'Compare cada bloco de pontos e traços (separados por espaço) com a tabela Morse.',
      inv: [{ label: 'Tabela Morse', desc: 'Traduz sinais de ponto (·) e traço (−) em letras.' }],
      setup() {
        const MORSE = {
          A: '·−', B: '−···', C: '−·−·', D: '−··', E: '·', F: '··−·',
          G: '−−·', H: '····', I: '··', J: '·−−−', K: '−·−', L: '·−··',
          M: '−−', N: '−·', O: '−−−', P: '·−−·', Q: '−−·−', R: '·−·',
          S: '···', T: '−', U: '··−', V: '···−', W: '·−−', X: '−··−',
          Y: '−·−−', Z: '−−··'
        };
        const words = ['PONTE', 'ABRIR', 'CHAVE', 'LIVRE', 'SENHA'];
        const plain = words[(Math.random() * words.length) | 0];
        const encoded = plain.split('').map(ch => MORSE[ch]).join('   ');

        const tableHtml = Object.entries(MORSE)
          .map(([k, v]) => `<span class="mono" style="display:inline-block;width:72px;font-size:.82rem"><b>${k}</b>: ${v}</span>`)
          .join('');

        $('pk').innerHTML = `<span class="mono">TRANSMISSÃO EM CÓDIGO MORSE</span><div class="cipher" style="font-size:1.25rem;letter-spacing:.12em;margin:10px 0">${encoded}</div>`;
        $('tool').innerHTML = `
          <div style="background:rgba(0,0,0,.35);border:1px solid var(--stone2);padding:8px;border-radius:4px;margin-bottom:10px;line-height:1.5">${tableHtml}</div>
          <div class="row">
            <input type="text" id="mr-in" placeholder="Digite a palavra de 5 letras..." maxlength="10" style="text-transform:uppercase">
            <button type="button" class="rn" id="mr-ok">CONFIRMAR MORSE</button>
          </div>`;

        const checkMorse = () => {
          if (solved) return;
          const val = $('mr-in').value.trim().toUpperCase();
          if (val === plain) {
            win(`Código Morse decifrado: "${plain}"!`, 'No Código Morse, cada letra é representada por uma combinação única de sinais curtos (·) e longos (−).');
            closeModal('puzzle-modal');
          } else {
            lose('Palavra incorreta! Confira cada letra na tabela Morse.');
          }
        };
        $('mr-ok').onclick = checkMorse;
        $('mr-in').onkeydown = e => { if (e.key === 'Enter') checkMorse(); };
      }
    },

    /* 4: Código A1Z26 (Números para Letras) */
    {
      short: 'Lab (A1Z26)',
      title: 'Câmara 4: Laboratório A1Z26 (1=A..26=Z)',
      threat: 'Sentinela guarda os tanques de runas!',
      time: 110,
      guard: { x: 580, minX: 370, maxX: 700, dir: -1, speed: 58 },
      story: 'Cada número representa a posição da letra no alfabeto (<code>1=A, 2=B, 3=C ... 26=Z</code>). Converta os números abaixo para revelar a senha.',
      hint: 'Consulte a tabela 1=A até 26=Z logo abaixo da sequência.',
      inv: [{ label: 'Tabela A1Z26', desc: 'Converte números (1-26) em letras (A-Z).' }],
      setup() {
        const words = ['RUNA', 'FUGA', 'CHAVE', 'PORTA', 'LIVRE'];
        const plain = words[(Math.random() * words.length) | 0];
        const nums = plain.split('').map(ch => AL.indexOf(ch) + 1).join(' - ');
        const legend = AL.split('').map((ch, idx) => `<span class="mono" style="display:inline-block;width:54px;font-size:.8rem"><b>${idx + 1}</b>=${ch}</span>`).join('');

        $('pk').innerHTML = `<span class="mono">CÓDIGO NUMÉRICO A1Z26</span><div class="cipher" style="font-size:1.3rem">${nums}</div>`;
        $('tool').innerHTML = `
          <div style="background:rgba(0,0,0,.35);border:1px solid var(--stone2);padding:8px;border-radius:4px;margin-bottom:10px;line-height:1.5">${legend}</div>
          <div class="row">
            <input type="text" id="a1-in" placeholder="Digite a palavra..." autocomplete="off" style="text-transform:uppercase">
            <button type="button" class="rn" id="a1-ok">CONFIRMAR A1Z26</button>
          </div>`;

        const checkA1 = () => {
          if (solved && !trainingMode) return;
          if ($('a1-in').value.trim().toUpperCase() === plain) {
            win(`Código A1Z26 decifrado: "${plain}"!`, 'A1Z26 substitui cada letra pela sua posição numérica no alfabeto (1 a 26).');
            if (!trainingMode) closeModal('puzzle-modal');
          } else {
            lose('Palavra incorreta! Confira cada número na tabela 1=A..26=Z.');
          }
        };
        $('a1-ok').onclick = checkA1;
        $('a1-in').onkeydown = e => { if (e.key === 'Enter') checkA1(); };
      }
    },

    /* 5: Vigenère (Guiada) */
    {
      short: 'Relógio (Vigenère)',
      title: 'Câmara 5: Câmara do Relógio (Vigenère)',
      threat: 'Guarda vigia as engrenagens!',
      time: 120,
      guard: { x: 560, minX: 350, maxX: 690, dir: -1, speed: 64 },
      story: 'Os cilindros usam a Cifra de Vigenère. Digite a palavra-chave mostrada no visor do cilindro (<code>' + runVigKey + '</code>) para ver a decifração ao vivo.',
      hint: 'Digite exatamente a chave mostrada no visor: ' + runVigKey + '.',
      inv: [{ label: 'Cilindro Vigenère', desc: 'Decifra textos usando uma palavra-chave.' }],
      setup() {
        const key = trainingMode ? ['RUNA', 'ELDO', 'CRIP', 'ALFA'][(Math.random() * 4) | 0] : runVigKey;
        const phrases = ['ABRA O RELICARIO AGORA', 'PORTA LIBERADA', 'FUGA AUTORIZADA'];
        const plain = phrases[(Math.random() * phrases.length) | 0];
        const enc = vigenere(plain, key, false);

        $('pk').innerHTML = `<span class="mono">MENSAGEM CIFRADA (VIGENÈRE) — CHAVE: <b>${key}</b></span><div class="cipher">${enc}</div>`;
        $('tool').innerHTML = `<input type="text" id="vig-key" placeholder="Digite a chave (${key})" maxlength="12" autocomplete="off"/><div class="cipher" id="vig-prev" style="color:var(--ok);font-size:1rem">Prévia: ...</div><button type="button" class="rn" id="vig-ok">CONFIRMAR DECIFRAÇÃO</button>`;

        $('vig-key').oninput = () => {
          const k = $('vig-key').value.trim().toUpperCase();
          $('vig-prev').textContent = k ? 'Prévia: ' + vigenere(enc, k, true) : 'Prévia: ...';
        };
        $('vig-ok').onclick = () => {
          if (solved && !trainingMode) return;
          const k = $('vig-key').value.trim().toUpperCase();
          if (vigenere(enc, k, true) === plain) {
            win(`Cofre do Relógio aberto com a chave "${k}"!`, 'Vigenère varia o deslocamento de cada letra usando uma palavra-chave.');
            if (!trainingMode) closeModal('puzzle-modal');
          } else {
            lose('Palavra-chave incorreta! Digite a chave mostrada no visor.');
          }
        };
      }
    },

    /* 6: Quadrado de Políbio 5x5 */
    {
      short: 'Pátio (Políbio)',
      title: 'Câmara 6: Pátio dos Holofotes (Políbio 5×5)',
      threat: 'Guarda patrulhando sob os holofotes!',
      time: 120,
      guard: { x: 590, minX: 360, maxX: 710, dir: -1, speed: 66 },
      story: 'O terminal usa o Quadrado de Políbio 5×5: cada par de dígitos representa (Linha, Coluna). Decifre os pares para abrir o elevador.',
      hint: 'O primeiro dígito é a Linha (1-5) e o segundo é a Coluna (1-5).',
      inv: [{ label: 'Matriz Políbio', desc: 'Converte coordenadas (Linha, Coluna) em letras.' }],
      setup() {
        const grid = [
          ['A', 'B', 'C', 'D', 'E'],
          ['F', 'G', 'H', 'I', 'K'],
          ['L', 'M', 'N', 'O', 'P'],
          ['Q', 'R', 'S', 'T', 'U'],
          ['V', 'W', 'X', 'Y', 'Z']
        ];
        const words = ['FUGIR', 'CHAVE', 'PORTA', 'SIGNO'];
        const plain = words[(Math.random() * words.length) | 0];
        const coords = plain.split('').map(ch => {
          for (let r = 0; r < 5; r++) {
            const c = grid[r].indexOf(ch === 'J' ? 'I' : ch);
            if (c !== -1) return `${r + 1}${c + 1}`;
          }
          return '11';
        }).join(' ');

        const tableHtml = `<table style="margin:6px auto;border-collapse:collapse;font-family:'Courier New',monospace;font-size:.85rem"><tr><th></th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr>${grid.map((row, r) => `<tr><th style="color:var(--gold);padding:2px 6px">${r + 1}</th>${row.map(ch => `<td style="border:1px solid #4a3a1c;padding:3px 7px;color:var(--rune)">${ch}</td>`).join('')}</tr>`).join('')}</table>`;

        $('pk').innerHTML = `<span class="mono">COORDENADAS DE POLÍBIO (LINHA, COLUNA)</span><div class="cipher">${coords}</div>${tableHtml}`;
        $('tool').innerHTML = `<input type="text" id="pol-in" placeholder="Digite a palavra decifrada (5 letras)" autocomplete="off"/><button type="button" class="rn" id="pol-ok">CONFIRMAR CÓDIGO</button>`;

        $('pol-ok').onclick = () => {
          if (solved) return;
          if ($('pol-in').value.trim().toUpperCase() === plain) {
            win(`Código de Políbio confirmado: "${plain}"!`, 'O Quadrado de Políbio transforma letras em pares numéricos (coordenadas).');
            closeModal('puzzle-modal');
          } else {
            lose('Palavra incorreta! Leia (Linha, Coluna) na tabela 5×5.');
          }
        };
      }
    },

    /* 7: Substituição Rúnica (Leet Simples) */
    {
      short: 'Elevador (Runas)',
      title: 'Câmara 7: Elevador Panorâmico (Substituição Rúnica)',
      threat: 'Painel do elevador protegido por código rúnico!',
      time: 120,
      guard: null, // Tight elevator shaft
      story: 'As vogais e consoantes-chave foram trocadas por dígitos rúnicos: <b>4=A, 3=E, 1=I, 0=O, 5=S, 7=T</b>. Traduza a senha do elevador.',
      hint: 'Troque cada número pela letra da legenda: 4=A, 3=E, 1=I, 0=O, 5=S, 7=T.',
      inv: [{ label: 'Código Rúnico', desc: 'Substitui números (4,3,1,0,5,7) por letras.' }],
      setup() {
        const phrases = ['ELEVADOR', 'PORTA ABERTA', 'SETOR ZERO', 'SAIDA LIVRE'];
        const plain = phrases[(Math.random() * phrases.length) | 0];
        const map = { A: '4', E: '3', I: '1', O: '0', S: '5', T: '7' };
        const enc = plain.split('').map(c => map[c] || c).join('');

        $('pk').innerHTML = `<span class="mono">SENHA RÚNICA DO ELEVADOR</span><div class="cipher" style="font-size:1.4rem">${enc}</div><div class="man" style="font-size:.85rem">Legenda: <b>4</b>=A · <b>3</b>=E · <b>1</b>=I · <b>0</b>=O · <b>5</b>=S · <b>7</b>=T</div>`;
        $('tool').innerHTML = `
          <div class="row">
            <input type="text" id="rn-in" placeholder="Digite a senha traduzida..." autocomplete="off" style="text-transform:uppercase">
            <button type="button" class="rn" id="rn-ok">DESTRAVAR ELEVADOR</button>
          </div>`;

        const checkRn = () => {
          if (solved && !trainingMode) return;
          if ($('rn-in').value.trim().toUpperCase() === plain) {
            win(`Elevador destravado: "${plain}"!`, 'Cifras de substituição simples trocam caracteres específicos por símbolos ou números fixos.');
            if (!trainingMode) closeModal('puzzle-modal');
          } else {
            lose('Senha incorreta! Confira a legenda 4=A, 3=E, 1=I, 0=O, 5=S, 7=T.');
          }
        };
        $('rn-ok').onclick = checkRn;
        $('rn-in').onkeydown = e => { if (e.key === 'Enter') checkRn(); };
      }
    },

    /* 8: Auditoria de Hash */
    {
      short: 'Heliporto (Hash)',
      title: 'Câmara 8: Heliporto da Torre (Auditoria Hash)',
      threat: 'Sentinela final vigia o terminal de fuga!',
      time: 140,
      guard: { x: 520, minX: 310, maxX: 600, dir: -1, speed: 68 },
      story: 'Neutralize o sentinela e audite as 4 ordens: se o <b>Hash original</b> for igual ao <b>Hash calculado</b>, clique em APROVAR; se for diferente, clique em DESCARTAR.',
      hint: 'Compare os dois códigos hexadecimais de cada ordem: iguais = APROVAR, diferentes = DESCARTAR.',
      inv: [{ label: 'Auditor Hash', desc: 'Verifica integridade das 4 ordens.' }],
      setup() {
        const pool = [
          'ABRIR PORTAO DO HELIPORTO',
          'DESATIVAR ALARME DO SETOR 9',
          'LIBERAR HELICOPTERO 7',
          'CORTAR ENERGIA DA TORRE 3',
          'ABRIR ELEVADOR DO BLOCO 4'
        ];
        const tp = x => /\d/.test(x) ? x.replace(/(\d)(?!.*\d)/, d => (+d + 1 + ((Math.random() * 8) | 0)) % 10) : x.replace(/O(?!.*O)/, '0');
        const pick = sh(pool).slice(0, 4);
        const bad = new Set(sh([0, 1, 2, 3]).slice(0, Math.random() < 0.5 ? 1 : 2));
        const O = pick.map((p, i) => [p, bad.has(i) ? tp(p) : p]);
        const ordersVisual = ['pending', 'pending', 'pending', 'pending'];
        EldenScene.setState({ ordersStatus: ordersVisual });
        let okCount = 0;

        $('pk').innerHTML = `<span class="mono">AUDITORIA HASH (${O.length} ordens)</span>`;
        $('tool').innerHTML = O.map((o, i) => `<div class="card" id="o${i}" style="flex:none"><b>Ordem ${i + 1}:</b> "${o[1]}"<br><small>Hash original: <code>${H(o[0])}</code><br>Hash calculado: <code>${H(o[1])}</code></small><div class="row" style="margin-top:8px"><button type="button" data-au="${i}" data-ap="1">APROVAR</button><button type="button" class="dg" data-au="${i}" data-ap="0">DESCARTAR</button></div></div>`).join('');

        $('tool').querySelectorAll('[data-au]').forEach(btn => {
          btn.onclick = () => {
            const i = +btn.dataset.au;
            const ap = +btn.dataset.ap;
            if ((solved && !trainingMode) || $('o' + i).classList.contains('done')) return;
            const good = O[i][0] === O[i][1];

            if (ap === (good ? 1 : 0)) {
              $('o' + i).classList.add('done');
              $('o' + i).querySelectorAll('button').forEach(b => (b.disabled = true));
              ordersVisual[i] = good ? 'ok' : 'bad';
              EldenScene.setState({ ordersStatus: ordersVisual.slice() });
              okCount++;
              fb('ok', good ? 'Ordem íntegra aprovada.' : 'Ordem adulterada descartada!');

              if (okCount === O.length) {
                win(`Auditoria concluída! Todas as ordens verificadas e o portão se abre para ${P}!`, 'Funções Hash detectam qualquer alteração nos dados comparando suas assinaturas.');
                if (!trainingMode) closeModal('puzzle-modal');
              }
            } else {
              lose(good ? 'Ordem íntegra (hashes iguais)!' : 'Ordem adulterada (hashes diferentes)!');
            }
          };
        });
      }
    }
  ];

  function loadLevel() {
    closeAllModals();

    if (lvl >= L.length) {
      const r = hp >= 75 ? 'Espião Lendário do Setor Zero' : hp >= 50 ? 'Cavaleiro Cifrador' : 'Sobrevivente por um fio';
      if (storyMode) {
        $('e-ico').textContent = 'FUGA CONCLUÍDA';
        $('e-t').textContent = 'Malakor foi derrotado!';
        $('e-s').textContent = `Título conquistado: ${r} (Integridade ${hp}%)`;
        $('e-x').innerHTML = `O portão do heliporto se abre! <em>${P}</em> quebrou todas as travas do <b>Arquiteto Malakor</b> e escapou do Setor Zero no Modo História!`;
      } else {
        $('e-ico').textContent = 'VITÓRIA';
        $('e-t').textContent = 'Fuga concluída!';
        $('e-s').textContent = `Título conquistado: ${r} (Integridade ${hp}%)`;
        $('e-x').innerHTML = `O portão do heliporto se abre. <em>${P}</em> embarca com os planos da Hydra-Net após neutralizar os sentinelas e quebrar 8 sistemas criptográficos distintos!`;
      }
      if (speedrunMode) {
        srEndTime = performance.now();
        const totalMs = srEndTime - srStartTime;
        const isNewPb = !srPb || totalMs < srPb.totalMs;
        renderSpeedrunResults(true, isNewPb, totalMs);
        if (isNewPb) {
          srPb = {
            totalMs,
            agent: P,
            splits: srSplits.map(s => (s ? s.totalMs : null))
          };
          saveSpeedrunPB(srPb);
        }
      } else {
        renderSpeedrunResults(false, false, 0);
      }
      EldenAudio.sWin();
      show('s-end');
      return;
    }

    const v = L[lvl];
    solved = solvedRooms.has(lvl);
    $('lv').textContent = lvl + 1;
    $('mt').textContent = v.title;
    $('modal-title').textContent = v.title;
    $('mth').textContent = v.threat;
    $('ms').innerHTML = v.story.replace(/\[N\]/g, P);

    fb('', '');
    $('nextb').style.display = solved ? 'inline-block' : 'none';
    $('hintb').disabled = solved || speedrunMode;
    $('hintb').textContent = speedrunMode ? 'Dica: OFF' : 'Dica (-10%)';
    $('tool').innerHTML = '';

    if (speedrunMode && !solved) {
      srChamberStart = performance.now();
    }

    tmax = t = v.time;
    $('tmb').style.width = '100%';

    if (storyMode && !roomStoryLocks[lvl]) {
      roomStoryLocks[lvl] = generateStoryLocks(lvl);
    }
    const curLocks = storyMode ? (roomStoryLocks[lvl] || []) : [];

    EldenScene.setState({
      level: lvl,
      solved,
      openProgress: solved ? 1 : 0,
      agentName: P,
      hoveredId: null,
      ordersStatus: [],
      discoveredClues: { ...discoveredClues },
      storyMode,
      storyLocks: curLocks,
      onGuardSpot: () => {
        EldenAudio.sAlert();
        lose('ALERTA! O guarda avistou você no cone vermelho de visão! Aborde-o clicando nele para atordoar ou eliminar.');
      }
    });

    if (v.guard) {
      const savedSt = roomGuardState[lvl] || 'active';
      EldenScene.setupGuard({ ...v.guard, status: savedSt });
    } else {
      EldenScene.setupGuard(null);
    }

    EldenScene.resetAgent(145, 360);
    renderInventory(v.inv);
    if (storyMode) {
      const rem = curLocks.filter(x => !x.unlocked).length;
      say(`<b>[TRANSMISSÃO]</b> ${MALAKOR_LINES[lvl] || ''}<br><i>(Use <b>WASD / Setas</b> ou clique para andar, <b>E</b> para interagir. Travas restantes: <b>${rem}/${curLocks.length}</b>)</i>`);
    } else {
      say(`<em>${P}</em> entrou em <b>${v.title}</b>. ${v.guard && EldenScene.getGuardStatus() === 'active' ? 'Cuidado com o guarda patrulhando! Clique nele para neutralizá-lo.' : 'Examine o terminal para resolver a cifra.'}`);
    }

    if (!solved) v.setup();
  }

  // ---------- Canvas Point & Click ----------
  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (EldenScene.W / rect.width),
      y: (e.clientY - rect.top) * (EldenScene.H / rect.height)
    };
  }

  canvas.addEventListener('mousemove', e => {
    if (activeScreen !== 's-game') return;
    const { x, y } = getCanvasCoords(e);
    const hs = EldenScene.hitTest(x, y);
    EldenScene.setState({ hoveredId: hs ? hs.id : null });
    canvas.style.cursor = hs ? 'pointer' : 'crosshair';
  });

  canvas.addEventListener('mouseleave', () => EldenScene.setState({ hoveredId: null }));

  function executeHotspotAction(hs) {
    if (!hs) return;
    if (hs.action === 'grimorio') openModal('grimorio-modal');
    else if (hs.action === 'clue') discoverClue(hs.clueId);
    else if (hs.action === 'story_lock') openStoryLock(hs.lockIndex);
    else if (hs.action === 'puzzle') openPuzzleIfClear();
    else if (hs.action === 'door') {
      if (solved) {
        lvl++;
        loadLevel();
      } else {
        say(`<em>${P}</em>: "A passagem está selada. Preciso resolver o terminal primeiro!"`);
      }
    }
  }

  canvas.addEventListener('click', e => {
    if (activeScreen !== 's-game' || over) return;
    const { x, y } = getCanvasCoords(e);
    const hs = EldenScene.hitTest(x, y);
    EldenScene.addRipple(x, y);

    if (hs) {
      EldenAudio.sClick();
      // Guard click opens QTE immediately without walking to the NPC
      if (hs.action === 'guard') {
        startGuardQTE();
        return;
      }
      EldenScene.moveAgentTo(hs.walkX, hs.walkY, () => executeHotspotAction(hs));
    } else if (y >= EldenScene.FLOOR_Y - 12) {
      EldenScene.moveAgentTo(x, y);
    }
  });

  // ---------- QTE Weapon Selection ----------
  function stopGuardQTE() {
    if (qteTimer) {
      clearInterval(qteTimer);
      qteTimer = null;
    }
    closeModal('guard-modal');
  }

  function startGuardQTE() {
    if (EldenScene.getGuardStatus() !== 'active') return;
    stopGuardQTE();
    qteLeft = QTE_MAX;
    $('qte-bar').style.width = '100%';
    $('qte-sec').textContent = QTE_MAX.toFixed(1) + 's';
    openModal('guard-modal');

    qteTimer = setInterval(() => {
      qteLeft = Math.max(0, qteLeft - 0.05);
      $('qte-bar').style.width = ((qteLeft / QTE_MAX) * 100) + '%';
      $('qte-sec').textContent = qteLeft.toFixed(1) + 's';
      if (qteLeft <= 0) {
        stopGuardQTE();
        EldenAudio.sAlert();
        lose('QTE expirou! Você demorou para escolher a arma e o guarda disparou o alarme!');
      }
    }, 50);
  }

  // ---------- Takedown Aiming Minigame (#s-takedown) ----------
  function startTakedownMinigame(mode, isAmbush = false) {
    stopGuardQTE();
    tdState.active = true;
    tdState.mode = mode;
    tdState.ambush = !!isAmbush;
    tdState.maxTime = 7;
    tdState.timeLeft = 7;
    tdState.elapsed = 0;
    tdState.mouseX = 480;
    tdState.mouseY = 220;
    tdState.targetX = 480;
    tdState.targetY = 195;

    if (mode === 'stun') {
      $('td-title').textContent = 'MIRA DE PRECISÃO — DARDO PEM';
      $('td-sub').textContent = 'Compense a respiração e acerte o visor ciano do guarda!';
      $('td-weapon-lbl').textContent = 'Dardo PEM';
      $('td-hint').innerHTML = 'Mova o mouse para alinhar a luneta no alvo <b style="color:var(--rune)">CIANO</b> e <b>CLIQUE</b> para atirar!';
    } else if (tdState.ambush) {
      $('td-title').textContent = 'EMBOSCADA! QTE — LÂMINA RÚNICA';
      $('td-sub').textContent = 'A barra azul zerou! Elimine o guarda que te alcançou ou será Game Over!';
      $('td-weapon-lbl').textContent = 'Lâmina Rúnica';
      $('td-hint').innerHTML = 'Alinhe no ponto <b style="color:var(--blood)">VERMELHO</b> e <b>CLIQUE</b> quando o anel estiver <b style="color:var(--ok)">VERDE/DOURADO</b> — errar é derrota imediata!';
    } else {
      $('td-title').textContent = 'GOLPE CRÍTICO — LÂMINA RÚNICA';
      $('td-sub').textContent = 'Mire no ponto fraco e clique quando o anel dourado fechar no centro!';
      $('td-weapon-lbl').textContent = 'Lâmina Rúnica';
      $('td-hint').innerHTML = 'Alinhe no ponto <b style="color:var(--blood)">VERMELHO</b> e <b>CLIQUE</b> quando o anel estiver <b style="color:var(--ok)">VERDE/DOURADO</b>!';
    }
    $('td-tmb').style.width = '100%';
    show('s-takedown');
  }

  function finishTakedown(hit) {
    tdState.active = false;
    show('s-game');
    if (hit) {
      if (tdState.ambush) {
        EldenAudio.sKill();
        t = tmax;
        $('tmb').style.width = '100%';
        say(`<em>${P}</em>: "Ufa! Contra-ataque letal! O guarda da patrulha foi eliminado antes de dar o alarme."`);
        fb('ok', 'Emboscada neutralizada! Barra azul reiniciada.');
      } else if (tdState.mode === 'stun') {
        EldenAudio.sStun();
        EldenScene.setGuardStatus('stunned');
        roomGuardState[lvl] = 'stunned';
        say(`<em>${P}</em>: "Disparo certeiro! O Dardo PEM atordoou o guarda. Terminal liberado!"`);
        fb('ok', 'Guarda atordoado com precisão!');
      } else {
        EldenAudio.sKill();
        EldenScene.setGuardStatus('killed');
        roomGuardState[lvl] = 'killed';
        say(`<em>${P}</em>: "Golpe silencioso perfeito! Sentinela eliminado com a Lâmina Rúnica."`);
        fb('ok', 'Guarda eliminado silenciosamente!');
      }
    } else {
      EldenAudio.sAlert();
      if (tdState.ambush) {
        hp = 0;
        lose('Você falhou no QuickTime Event contra o guarda que te alcançou!');
      } else {
        lose('Você errou o alvo no minigame de mira! O sentinela percebeu o ataque!');
      }
    }
  }

  function updateTakedown(dt) {
    tdState.elapsed += dt;
    tdState.timeLeft -= dt;
    $('td-tmb').style.width = Math.max(0, (tdState.timeLeft / tdState.maxTime) * 100) + '%';

    // Target movement
    if (tdState.mode === 'stun') {
      tdState.targetX = 480 + Math.sin(tdState.elapsed * 1.9) * 210;
      tdState.targetY = 195 + Math.cos(tdState.elapsed * 2.5) * 32;
    } else {
      tdState.targetX = 480 + Math.sin(tdState.elapsed * 1.3) * 140;
      tdState.targetY = 205 + Math.sin(tdState.elapsed * 2.2) * 24;
      tdState.ringRadius = 22 + Math.abs(Math.sin(tdState.elapsed * 3.1)) * 52;
    }

    if (tdState.timeLeft <= 0) {
      finishTakedown(false);
    }
  }

  function renderTakedown(tSec) {
    const c = aimCtx;
    c.clearRect(0, 0, 960, 440);

    // Dark atmospheric backdrop (exact palette)
    c.fillStyle = PAL.deep;
    c.fillRect(0, 0, 960, 440);
    c.strokeStyle = PAL.stone2;
    c.lineWidth = 2;
    for (let x = 0; x < 960; x += 60) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 440); c.stroke();
    }
    for (let y = 0; y < 440; y += 60) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(960, y); c.stroke();
    }

    // Close-up 2D Guard Silhouette centered around targetX/targetY
    const gx = tdState.targetX;
    const gy = tdState.targetY;
    c.fillStyle = PAL.bloodDark;
    c.fillRect(gx - 58, gy + 28, 116, 160);
    c.strokeStyle = PAL.black;
    c.lineWidth = 4;
    c.strokeRect(gx - 58, gy + 28, 116, 160);
    c.fillStyle = PAL.blood;
    c.fillRect(gx - 54, gy + 28, 108, 14);

    // Helmet
    c.fillStyle = PAL.stone2;
    c.fillRect(gx - 42, gy - 54, 84, 82);
    c.strokeRect(gx - 42, gy - 54, 84, 82);

    // Target Weakpoint
    if (tdState.mode === 'stun') {
      c.fillStyle = PAL.rune;
      c.fillRect(gx - 26, gy - 16, 52, 18);
      c.strokeStyle = PAL.gold2;
      c.lineWidth = 2.5;
      c.beginPath(); c.arc(gx, gy - 7, 26, 0, Math.PI * 2); c.stroke();
    } else {
      c.fillStyle = PAL.threat;
      c.beginPath(); c.arc(gx, gy, 18, 0, Math.PI * 2); c.fill();
      // Timing ring
      const inSweet = tdState.ringRadius <= 42;
      c.strokeStyle = inSweet ? PAL.ok : PAL.gold2;
      c.lineWidth = 4;
      c.beginPath(); c.arc(gx, gy, tdState.ringRadius, 0, Math.PI * 2); c.stroke();
    }

    // Player Aim Crosshair (with breathing sway in stun mode)
    const swayX = tdState.mode === 'stun' ? Math.sin(tSec * 2.7) * 14 : 0;
    const swayY = tdState.mode === 'stun' ? Math.cos(tSec * 2.1) * 10 : 0;
    const ax = tdState.mouseX + swayX;
    const ay = tdState.mouseY + swayY;

    c.strokeStyle = tdState.mode === 'stun' ? PAL.rune : PAL.gold2;
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(ax, ay, 30, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(ax - 44, ay); c.lineTo(ax - 12, ay);
    c.moveTo(ax + 12, ay); c.lineTo(ax + 44, ay);
    c.moveTo(ax, ay - 44); c.lineTo(ax, ay - 12);
    c.moveTo(ax, ay + 12); c.lineTo(ax, ay + 44);
    c.stroke();
    c.fillStyle = PAL.blood;
    c.beginPath(); c.arc(ax, ay, 3.5, 0, Math.PI * 2); c.fill();
  }

  aimCanvas.addEventListener('mousemove', e => {
    if (!tdState.active) return;
    const rect = aimCanvas.getBoundingClientRect();
    tdState.mouseX = (e.clientX - rect.left) * (960 / rect.width);
    tdState.mouseY = (e.clientY - rect.top) * (440 / rect.height);
  });

  aimCanvas.addEventListener('click', e => {
    if (!tdState.active) return;
    const rect = aimCanvas.getBoundingClientRect();
    tdState.mouseX = (e.clientX - rect.left) * (960 / rect.width);
    tdState.mouseY = (e.clientY - rect.top) * (440 / rect.height);

    const tSec = performance.now() / 1000;
    const swayX = tdState.mode === 'stun' ? Math.sin(tSec * 2.7) * 14 : 0;
    const swayY = tdState.mode === 'stun' ? Math.cos(tSec * 2.1) * 10 : 0;
    const ax = tdState.mouseX + swayX;
    const ay = tdState.mouseY + swayY;

    if (tdState.mode === 'stun') {
      const dist = Math.hypot(ax - tdState.targetX, ay - (tdState.targetY - 7));
      finishTakedown(dist <= 38);
    } else {
      const dist = Math.hypot(ax - tdState.targetX, ay - tdState.targetY);
      const timingOk = tdState.ringRadius <= 46;
      finishTakedown(dist <= 44 && timingOk);
    }
  });

  $('btn-td-abort').onclick = () => {
    tdState.active = false;
    show('s-game');
    say(`<em>${P}</em>: "Recuei da mira antes de atirar."`);
  };

  $('btn-stun-guard').onclick = () => startTakedownMinigame('stun');
  $('btn-kill-guard').onclick = () => startTakedownMinigame('kill');
  $('btn-close-guard').onclick = () => stopGuardQTE();

  // ---------- UI Events ----------
  document.addEventListener('click', e => {
    if (e.target.closest('button')) EldenAudio.sClick();
  });

  function startTrainingCipher(idx) {
    trainingMode = true;
    storyMode = false;
    speedrunMode = false;
    solved = false;
    over = false;
    trainIdx = idx;
    const item = L[idx];
    if (!item) return;
    closeModal('train-modal');
    $('modal-title').textContent = 'TREINO — ' + item.short;
    $('ms').innerHTML = item.story.replace(/\[N\]/g, P);
    fb('', '');
    item.setup();
    openModal('puzzle-modal');
  }

  function openTrainingMenu() {
    const grid = $('train-list');
    if (grid) {
      grid.innerHTML = L.map((room, i) => `
        <button type="button" class="bp-room" data-train="${i}" style="text-align:left;cursor:pointer">
          <b>${i + 1}. ${room.short}</b><br>
          <small style="color:var(--rune)">Praticar sem limite de tempo</small>
        </button>
      `).join('');
      grid.querySelectorAll('[data-train]').forEach(btn => {
        btn.onclick = () => startTrainingCipher(+btn.dataset.train);
      });
    }
    openModal('train-modal');
  }

  $('btn-start-train').onclick = () => {
    P = esc($('pname').value.trim() || 'Aprendiz');
    EldenAudio.init();
    openTrainingMenu();
  };

  $('btn-close-train').onclick = () => closeModal('train-modal');

  $('btn-enter').onclick = () => {
    trainingMode = false;
    storyMode = false;
    P = esc($('pname').value.trim() || 'Agente Sem Nome');
    EldenAudio.init();
    $('intro-text').innerHTML = `<p>O agente secreto <em>${P}</em> invadiu a fortaleza de 8 câmaras distintas da <em>Hydra-Net</em>.</p>
<p>Além de neutralizar guardas patrulhando (atordoando com Dardo PEM ou eliminando com Lâmina Rúnica), você enfrentará 8 cifras acessíveis: César, Atbash, Morse, A1Z26, Vigenère, Políbio, Substituição Rúnica e Hash.</p>`;
    show('s-intro');
  };

  $('btn-start-story').onclick = () => {
    storyMode = true;
    P = esc($('pname').value.trim() || 'Agente Sem Nome');
    EldenAudio.init();
    $('intro-text').innerHTML = `<p><b>MODO HISTÓRIA — A FUGA DE MALAKOR:</b></p>
<p>O <em>Arquiteto Malakor</em> trancou <em>${P}</em> nas profundezas do Setor Zero! Para escapar, você precisará explorar cada câmara andando livremente (<b>WASD / Setas</b> ou clique, e <b>E</b> para interagir).</p>
<p>A cada nova fase, Malakor instala <b>mais travas criptográficas</b> pela sala (de 2 até 4 enigmas por câmara!). Desative todas as travas antes de acessar o Terminal Principal.</p>`;
    show('s-intro');
  };

  $('pname').addEventListener('keydown', e => {
    if (e.key === 'Enter') $('btn-enter').click();
  });

  function startRun(isSpeedrun, isStory = storyMode) {
    stopGuardQTE();
    tdState.active = false;
    trainingMode = false;
    speedrunMode = !!isSpeedrun;
    storyMode = !isSpeedrun && !!isStory;
    runShift = 3 + ((Math.random() * 19) | 0);
    runVigKey = ['RUNA', 'ELDO', 'CRIP', 'ALFA'][(Math.random() * 4) | 0];
    runRsaPin = 12 + ((Math.random() * 25) | 0);
    hp = 100;
    lvl = 0;
    maxUnlocked = 0;
    solvedRooms = new Set();
    roomGuardState = {};
    roomStoryLocks = {};
    discoveredClues = {};
    over = false;

    if (speedrunMode) {
      srStartTime = performance.now();
      srChamberStart = srStartTime;
      srEndTime = 0;
      srSplits = [];
      $('speedrun-hud').classList.add('on');
      updateSpeedrunHud(srStartTime);
    } else {
      srStartTime = 0;
      srChamberStart = 0;
      srEndTime = 0;
      srSplits = [];
      $('speedrun-hud').classList.remove('on');
    }

    setHp();
    updateClueCount();
    $('who').textContent = '— Agente: ' + P + (speedrunMode ? ' [SPEEDRUN]' : storyMode ? ' [MODO HISTÓRIA]' : '');
    show('s-game');
    loadLevel();
  }

  $('btn-start-game').onclick = () => startRun(false, storyMode);

  $('btn-start-speedrun').onclick = () => {
    P = esc($('pname').value.trim() || 'Speedrunner');
    EldenAudio.init();
    startRun(true, false);
  };

  $('btn-sr-reset').onclick = () => startRun(true);
  $('btn-sr-again').onclick = () => startRun(true);

  $('btn-restart').onclick = () => {
    updateStartPbDisplay();
    show('s-start');
  };
  $('btn-open-puzzle').onclick = openPuzzleIfClear;
  $('btn-close-puzzle').onclick = () => closeModal('puzzle-modal');
  $('btn-grimorio').onclick = () => openModal('grimorio-modal');
  $('btn-close-grimorio').onclick = () => closeModal('grimorio-modal');
  $('btn-notebook').onclick = openNotebook;
  $('btn-close-notebook').onclick = () => closeModal('notebook-modal');
  $('btn-map').onclick = openMap;
  $('btn-close-map').onclick = () => closeModal('map-modal');
  $('hintb').onclick = hint;

  $('nextb').onclick = () => {
    lvl++;
    loadLevel();
  };

  $('musbtn').onclick = () => {
    const on = EldenAudio.toggleMusic();
    $('musbtn').textContent = 'Música: ' + (on ? 'ON' : 'OFF');
  };

  $('trackbtn').onclick = () => {
    const name = EldenAudio.cycleTrack();
    $('musbtn').textContent = 'Música: ON';
    $('trackbtn').textContent = 'Trilha: ' + (EldenAudio.getTrackIndex() + 1);
    say(`<b>[Áudio]</b> Tocando agora: <i>${name}</i>`);
  };

  const keysDown = new Set();
  function syncMoveKeys() {
    if (activeScreen !== 's-game' || over || document.querySelector('.modal.open') || document.activeElement?.tagName === 'INPUT') {
      EldenScene.setKeyVec(0, 0);
      return;
    }
    let kx = 0, ky = 0;
    if (keysDown.has('a') || keysDown.has('arrowleft')) kx -= 1;
    if (keysDown.has('d') || keysDown.has('arrowright')) kx += 1;
    if (keysDown.has('w') || keysDown.has('arrowup')) ky -= 1;
    if (keysDown.has('s') || keysDown.has('arrowdown')) ky += 1;
    EldenScene.setKeyVec(kx, ky);
  }

  window.addEventListener('blur', () => {
    keysDown.clear();
    EldenScene.setKeyVec(0, 0);
  });

  document.addEventListener('keyup', e => {
    keysDown.delete(e.key.toLowerCase());
    syncMoveKeys();
  });

  document.addEventListener('keydown', e => {
    const kl = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(kl)) {
      keysDown.add(kl);
      syncMoveKeys();
    }
    if (kl === 'e' && activeScreen === 's-game' && !over && !document.querySelector('.modal.open') && document.activeElement?.tagName !== 'INPUT') {
      const near = EldenScene.getNearestHotspot();
      if (near) {
        EldenAudio.sClick();
        if (near.action === 'guard') startGuardQTE();
        else executeHotspotAction(near);
      }
    }
    if ($('guard-modal').classList.contains('open')) {
      if (e.key === '1') $('btn-stun-guard').click();
      else if (e.key === '2') $('btn-kill-guard').click();
    }
    if (e.key === 'Escape') {
      stopGuardQTE();
      closeAllModals();
    }
    if (
      speedrunMode &&
      (e.key === 'r' || e.key === 'R') &&
      !e.ctrlKey && !e.metaKey && !e.altKey &&
      document.activeElement?.tagName !== 'INPUT' &&
      activeScreen !== 's-start' &&
      activeScreen !== 's-intro'
    ) {
      startRun(true);
    }
  });

  updateStartPbDisplay();
})();
