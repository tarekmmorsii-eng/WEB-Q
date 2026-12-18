{
  const mode = document.getElementById('practice-mode');
  const reset = document.getElementById('practice-reset');
  const show = document.getElementById('practice-show');
  const quickButtons = document.querySelectorAll('[data-practice-mode]');
  const frame = document.getElementById('practice-page');
  const overlay = document.getElementById('practice-masks');
  const status = document.getElementById('practice-status');
  const hint = document.getElementById('practice-hint');
  const noteGuide = document.getElementById('practice-note-guide');
  const number = new Intl.NumberFormat(welcomeLanguage === 'ar' ? 'ar-EG' : welcomeLanguage);
  const copy = typeof welcomePractice === 'undefined' ? null : welcomePractice;
  const surahs = { 100: 'العاديات', 101: 'القارعة', 102: 'التكاثر' };

  // Sample reviews match the earlier walkthrough. Number positions come from the photo.
  const ratings = {
    '100:6': ['good', 58.33, 5.16],
    '100:7': ['medium', 18.24, 5.16],
    '100:8': ['weak', 69.51, 11.51],
    '100:9': ['good', 2.06, 11.51],
    '100:10': ['weak', 53.82, 17.97],
    '101:2': ['medium', 50.88, 37.14],
    '101:4': ['good', 30.10, 43.49],
    '101:5': ['weak', 62.65, 49.95],
    '102:1': ['good', 72.65, 81.82],
    '102:2': ['medium', 39.71, 81.82],
  };
  const difficult = {
    '100:6:4': 'forgotten',
    '100:9:3': 'pronunciation',
    '101:4:5': 'forgotten',
    '101:5:4': 'pronunciation',
    '101:7:3': 'forgotten',
    '102:1:2': 'forgotten',
  };
  const verses = new Map();
  for (const [line, { parts }] of mushafPage600.entries()) {
    for (const word of parts.filter(part => part.type === 'word')) {
      const key = `${word.surah}:${word.ayah}`;
      const id = `${key}:${word.position}`;
      if (!verses.has(key)) {
        const label = copy?.verse(number.format(word.ayah), copy.surahs[word.surah]) ?? `الآية ${number.format(word.ayah)} من سورة ${surahs[word.surah]}`;
        verses.set(key, { key, label, words: [] });
      }
      verses.get(key).words.push({ ...word, id, line, bounds: mushafPage600Targets[id] });
    }
  }
  const verseList = [...verses.values()];
  const words = verseList.flatMap(verse => verse.words.map(word => ({
    label: copy?.word(number.format(word.position), verse.label) ?? `الكلمة ${number.format(word.position)} من ${verse.label}`,
    words: [word],
  })));
  const levels = { weak: 'أحمر', medium: 'أصفر', good: 'أخضر' };
  let count = 0;
  let revealed = 0;

  function pickHalf(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const chosen = new Set(shuffled.slice(0, Math.ceil(items.length / 2)));
    return items.filter(item => chosen.has(item));
  }

  function versePortions(edge, keep) {
    return verseList.map(verse => {
      const at = edge === 'first' ? 0 : verse.words.length - 1;
      const selected = keep ? verse.words.filter((_, index) => index !== at) : [verse.words[at]];
      return { label: verse.label, words: selected };
    }).filter(verse => verse.words.length);
  }

  function groupsFor(value) {
    switch (value) {
      case 'all': return verseList;
      case 'random-verses': return pickHalf(verseList);
      case 'first': return versePortions('first', false);
      case 'last': return versePortions('last', false);
      case 'first-only': return versePortions('first', true);
      case 'last-only': return versePortions('last', true);
      case 'random-words': return pickHalf(words);
      case 'all-words': return words;
      case 'difficult': return words.filter(group => difficult[group.words[0].id]);
      default: return verseList.filter(verse => (ratings[verse.key]?.[0] ?? 'unrated') === value);
    }
  }

  // Each line of a wrapped verse gets a separate touch area and shares the same reveal state.
  function lineBounds(groupWords) {
    const rows = new Map();
    for (const { line, bounds } of groupWords) {
      const [left, top, width, height] = bounds;
      const row = rows.get(line);
      rows.set(line, row ? [Math.min(row[0], left), top, Math.max(row[2], left + width), height] : [left, top, left + width, height]);
    }
    return [...rows.values()].map(([left, top, right, height]) => [left, top, right - left, height]);
  }

  function updateStatus() {
    status.textContent = count ? (copy?.progress(number.format(revealed), number.format(count)) ?? `كشفت ${number.format(revealed)} من ${number.format(count)} موضعًا`) : '';
  }

  function addMask(group, value) {
    const buttons = lineBounds(group.words).map((bounds, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'practice-mask';
      button.setAttribute('aria-label', (copy?.reveal(group.label) ?? `اكشف ${group.label}`));
      if (index) button.tabIndex = -1;
      if (value === 'difficult') button.dataset.note = difficult[group.words[0].id];
      placePageTarget(button, bounds);
      overlay.append(button);
      return button;
    });
    const revealedText = group.words.map(word => word.word).join(' ');
    let visible = false;
    for (const button of buttons) {
      button.addEventListener('click', () => {
        visible = !visible;
        revealed += visible ? 1 : -1;
        for (const area of buttons) {
          area.classList.toggle('is-revealed', visible);
          area.setAttribute('aria-label', visible ? (copy?.hide(revealedText) ?? `${revealedText}، اضغط لإعادة الإخفاء`) : (copy?.reveal(group.label) ?? `اكشف ${group.label}`));
        }
        updateStatus();
      });
    }
  }

  function addRatingMarkers() {
    for (const [key, [level, left, top]] of Object.entries(ratings)) {
      const marker = document.createElement('span');
      marker.className = 'practice-rating';
      marker.dataset.level = level;
      marker.setAttribute('aria-hidden', 'true');
      marker.textContent = number.format(Number(key.split(':')[1]));
      placePageTarget(marker, [left, top, 5.39, 2.86]);
      overlay.append(marker);
    }
  }

  function startRound() {
    const value = mode.value;
    overlay.replaceChildren();
    const groups = value ? groupsFor(value) : [];
    const isRating = Boolean(levels[value]) || value === 'unrated';
    const isDifficult = value === 'difficult';
    if (isRating) addRatingMarkers();
    for (const group of groups) addMask(group, value);

    count = groups.length;
    revealed = 0;
    updateStatus();
    reset.disabled = show.disabled = !value;
    const quickMode = isRating ? 'weak' : value;
    for (const button of quickButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.practiceMode === quickMode));
    }
    noteGuide.hidden = !isDifficult;
    hint.hidden = !isRating && !isDifficult;
    if (isDifficult) {
      hint.textContent = copy?.difficult ?? 'جرّب على كلمات معلّمة مسبقًا. لما تكشف كلمة، يظهر لون الصعوبة: الأصفر للنسيان والبرتقالي لصعوبة النطق.';
    } else if (isRating) {
      hint.textContent = value === 'unrated' ? (copy?.unrated ?? 'التقييمات هنا أمثلة. الآيات اللي أرقامها داخل دوائر المصحف العادية هي غير المقيّمة.') : (copy?.rating(value) ?? `التقييمات هنا أمثلة. خلفية رقم كل آية مخفية باللون ال${levels[value]}.`);
    }
  }

  function startAndShowPage() {
    startRound();
    if (frame.getBoundingClientRect().bottom > window.innerHeight) {
      frame.scrollIntoView({ block: 'nearest' });
    }
  }

  for (const button of quickButtons) {
    button.addEventListener('click', () => {
      mode.value = button.dataset.practiceMode;
      startAndShowPage();
    });
  }
  mode.addEventListener('change', startAndShowPage);
  reset.addEventListener('click', startRound);
  show.addEventListener('click', () => {
    mode.value = '';
    startRound();
    mode.focus();
  });
  startRound();
}
