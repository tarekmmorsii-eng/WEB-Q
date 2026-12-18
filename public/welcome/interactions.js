const welcomeLanguage = document.documentElement.lang;
const welcomeRTL = document.documentElement.dir === 'rtl';
const welcomeMedia = new URL('media/', document.baseURI);
const welcomeT = key => typeof welcomeCopy === 'undefined' ? key : (welcomeCopy[key] ?? key);
const reader = document.getElementById('page-600');
const wordsContainer = document.getElementById('demo-word-targets');
const card = document.getElementById('word-card');
const wordTitle = document.getElementById('selected-word');
const wordMeaning = document.getElementById('selected-meaning');
const wordStatus = document.getElementById('word-status');
const replay = document.getElementById('play-word');
const sound = new Audio();
sound.preload = 'none';
let selected;
let playbackRequest = 0;

function stopWord() {
  playbackRequest++;
  sound.pause();
}

async function pronounce(word) {
  stopWord();
  const request = playbackRequest;
  const address = [word.surah, word.ayah, word.position].map(number => String(number).padStart(3, '0')).join('_');
  const url = 'https://audio.qurancdn.com/wbw/' + address + '.mp3';
  wordStatus.textContent = '';
  if (sound.src === url) {
    sound.currentTime = 0;
  } else {
    sound.src = url;
  }
  try {
    await sound.play();
  } catch {
    if (request === playbackRequest) {
      wordStatus.textContent = welcomeT('تعذّر تشغيل الصوت. جرّب إعادة الاستماع.');
      placeCard();
    }
  }
}

function placeCard() {
  if (card.hidden) return;
  const pageBounds = reader.getBoundingClientRect();
  const wordBounds = selected.button.getBoundingClientRect();
  const above = wordBounds.top - pageBounds.top - card.offsetHeight - 6;
  const below = wordBounds.bottom - pageBounds.top + 5;
  const available = pageBounds.height - card.offsetHeight - 6;
  const top = below <= available || above < 6 ? Math.min(below, available) : above;
  const left = wordBounds.left - pageBounds.left + (wordBounds.width - card.offsetWidth) / 2;
  card.style.top = Math.max(6, top) + 'px';
  card.style.left = Math.max(6, Math.min(left, pageBounds.width - card.offsetWidth - 8)) + 'px';
}

function selectWord(button, word) {
  if (selected) selected.button.setAttribute('aria-pressed', 'false');
  selected = { button, word };
  button.setAttribute('aria-pressed', 'true');
  wordTitle.textContent = word.word;
  wordMeaning.dir = 'rtl';
  wordMeaning.lang = 'ar';
  wordMeaning.textContent = word.meaning.replaceAll('`', '');
  card.hidden = false;
  placeCard();
  pronounce(word);
}

function closeWord(restoreFocus = false) {
  if (!selected) return;
  stopWord();
  selected.button.setAttribute('aria-pressed', 'false');
  if (restoreFocus) selected.button.focus({ preventScroll: true });
  selected = undefined;
  card.hidden = true;
}

const pageWords = mushafPage600.flatMap(line => line.parts.filter(part => part.type === 'word'));
for (const word of pageWords) {
  const key = [word.surah, word.ayah, word.position].join(':');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'quran-word';
  button.setAttribute('aria-label', word.word);
  button.setAttribute('aria-pressed', 'false');
  placePageTarget(button, mushafPage600Targets[key]);
  button.addEventListener('click', () => selectWord(button, word));
  wordsContainer.append(button);
}

new ResizeObserver(placeCard).observe(reader, { box: 'border-box' });
replay.addEventListener('click', () => { if (selected) pronounce(selected.word); });
document.getElementById('close-word').addEventListener('click', () => closeWord(true));
reader.addEventListener('keydown', event => { if (event.key === 'Escape') closeWord(true); });
document.addEventListener('click', event => { if (!reader.contains(event.target)) closeWord(); });

const galleries = {
  ratings: [
    ["rating600-surah","تقييم حفظ السورة"],
    ["rating600-ayah","تقييم آية واحدة"],
    ["rating600-stats","إحصاءات قوة الحفظ"],
  ],
  record: [
    ["record-guide-live","تسجيل متتابع من آية إلى التالية"],
    ["record-guide-own-player","تلاوتك على صفحة المصحف مع تظليل الآية"],
    ["record-guide-tab-send","مشاركة التلاوة داخل المصحف أو كملف صوتي"],
  ],
  tajweed: [
    ["tajweed-juz30-web","ألوان أحكام التجويد في جزء عمّ"],
    ["tajweed-lesson-web","شرح حكم المدّ الطبيعي"],
    ["tajweed-page-witnesses-web","أمثلة من الصفحة الحالية"],
    ["tajweed-surah-witnesses-web","أمثلة من السورة"],
    ["tajweed-page-quiz-web","اختبار أحكام التجويد من الصفحة الحالية"],
  ],
  irab: [
    ["irab-verse-web","إعراب الآية"],
    ["irab-words-web","إعراب الكلمات والروابط بينها"],
    ["irab-books-web","كتب الإعراب المتاحة"],
  ],
  'similar-guide': [
    ["similar-guide-inside","دليل المتشابهات حسب السورة"],
    ["similar-ayah-results","متشابهات آية بعينها"],
  ],
  similar: [
    ["similar-verses","اختبار «اعرف الموضع ثم أكمل»"],
    ["similar-rounds","جولات لمراجعة المتشابهات"],
  ],
};

for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const catalogue = galleries[gallery.dataset.gallery];
  const entries = typeof welcomeGalleryImages === 'undefined' ? catalogue : catalogue.filter(([file]) => welcomeGalleryImages.has(file));
  if (!entries.length) {
    gallery.hidden = true;
    continue;
  }
  const track = document.createElement('div');
  track.className = 'gallery-track';
  if (entries.length > 1) track.tabIndex = 0;
  track.setAttribute('aria-label', welcomeT('اللقطات، استخدم السهمين للتنقل'));
  const controls = document.createElement('div');
  controls.className = 'gallery-controls';
  const position = document.createElement('span');
  position.className = 'gallery-position';
  position.dir = 'ltr';
  position.setAttribute('aria-live', 'polite');
  const prev = document.createElement('button');
  const next = document.createElement('button');
  for (const [button, text, label] of [[prev, welcomeRTL ? '→' : '←', 'اللقطة السابقة'], [next, welcomeRTL ? '←' : '→', 'اللقطة التالية']]) {
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-label', welcomeT(label));
  }
  controls.append(prev, position, next);

  const slides = entries.map(([file, sourceTitle]) => {
    const title = welcomeT(sourceTitle);
    const figure = document.createElement('figure');
    figure.className = 'gallery-slide';
    const link = document.createElement('a');
    link.className = 'preview-link gallery-shot mushaf-frame';
    link.href = new URL(file + '.webp', welcomeMedia).href;
    link.setAttribute('aria-label', welcomeT('كبّر لقطة') + ' ' + title);
    const img = document.createElement('img');
    img.src = link.href;
    img.alt = title;
    img.loading = 'lazy';
    link.append(img);
    const caption = document.createElement('figcaption');
    const label = document.createElement('strong');
    label.textContent = title;
    caption.append(label);
    figure.append(link, caption);
    track.append(figure);
    return figure;
  });
  gallery.append(track);
  if (entries.length > 1) gallery.append(controls);

  let index = 0;
  const arabic = new Intl.NumberFormat(welcomeLanguage === 'ar' ? 'ar-EG' : welcomeLanguage);
  function update(at) {
    index = at;
    prev.disabled = at === 0;
    next.disabled = at === slides.length - 1;
    position.textContent = arabic.format(at + 1) + ' / ' + arabic.format(slides.length);
  }
  const leadingEdge = element => element.getBoundingClientRect()[welcomeRTL ? 'right' : 'left'];
  function go(at) {
    if (at < 0 || at >= slides.length) return;
    const distance = leadingEdge(slides[at]) - leadingEdge(track);
    track.scrollBy({ left: distance, behavior: 'instant' });
    update(at);
  }
  function sync() {
    const start = leadingEdge(track);
    const at = slides.findIndex(slide => Math.abs(leadingEdge(slide) - start) < slide.clientWidth / 2);
    if (at >= 0 && at !== index) update(at);
  }
  prev.addEventListener('click', () => go(index - 1));
  next.addEventListener('click', () => go(index + 1));
  track.addEventListener('scroll', sync, { passive: true });
  track.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(index + (event.key === (welcomeRTL ? 'ArrowLeft' : 'ArrowRight') ? 1 : -1));
  });
  update(0);
}
