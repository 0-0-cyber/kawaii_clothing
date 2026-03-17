/* simple Kisekae implementation using HTML5 Canvas
   - 複数アイテムを配列で管理 (画像はImageオブジェクト)
   - クリックで選択、ドラッグで移動、スライダーで拡大/回転
   - 前面/背面/表示切替/削除
   - 合成を PNG としてダウンロード
*/

// --- サンプルの "アイテム" 定義 ---
// 実際は transparent PNG や SVG ファイルを assets に置いて利用してください。
// サンプルは簡易SVGを dataURL として使っています（簡単に差し替え可能）
const assets = {
  base: createSVGDataURLBase(),
  tops1: 'assets/dress.png',
  skirt1: 'https://itemimg-plm.adss-sys.com/itemimg/PL030/A0PL0000OLRI/01_001-750.jpg',
  tops3: 'assets/250424_pium_products-214.png',
  skirt2: 'assets/lizlisa253-5114-0-s-01-pl.png',
  skirt3: 'assets/pink_skirt.png',
  pants1: 'https://dependoll.jp/cdn/shop/files/IMG_6442.jpg?v=1750410803&width=1200',
  tops4: 'https://itemimg-aws.adss-sys.com/itemimg/AL040/A0AL0000PFFZ/03_005-432.jpg',
  tops5: 'https://bunnyapartment.com/wp-content/uploads/2024/12/HC244KT1224-9.jpg?resize=1280,1536'
};

// 最初にステージに置くアイテムたち（空で開始する or サンプルを入れる）
const initialItems = [
  { id: 'base', name: 'Base', src: assets.base, x: 300, y: 420, scale: 1, rot: 0, visible: true, fixed: true }
];

let items = initialItems.slice();
let activeIndex = null;

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const scaleInput = document.getElementById('scale');
const rotateInput = document.getElementById('rotate');
const activeName = document.getElementById('activeName');

const bringFrontBtn = document.getElementById('bringFront');
const sendBackBtn  = document.getElementById('sendBack');
const toggleVisBtn = document.getElementById('toggleVis');
const removeBtn    = document.getElementById('remove');
const downloadBtn  = document.getElementById('download');

const itemsListEl = document.getElementById('itemsList');

// ユーティリティ: 画像を読み込み items に Image を格納
function loadImagesForItems(cb){
  let remaining = items.length;
  if(remaining===0){ cb(); return; }
  items.forEach(it => {
    if(it.img){ if(--remaining===0) cb(); return; }
    const img = new Image();
    img.onload = () => { it.img = img; if(--remaining===0) cb(); };
    img.onerror = () => { console.error('img load fail', it.src); if(--remaining===0) cb(); };
    img.src = it.src;
  });
}

// 描画
function redraw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // 背景薄い紫を再現（canvasの領域のみ）
  ctx.fillStyle = 'rgba(241,235,255,0.6)';
  ctx.fillRect(0,0,canvas.width,canvas.height);

  items.forEach((it, idx) => {
    if(!it.visible || !it.img) return;
    const img = it.img;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot * Math.PI/180);
    ctx.scale(it.scale, it.scale);
    ctx.drawImage(img, -img.width/2, -img.height/2);
    ctx.restore();

    // 選択中アイテムの枠
    if(idx === activeIndex){
      ctx.save();
      ctx.strokeStyle = '#1700d6';
      ctx.lineWidth = 2;
      const w = it.img.width * it.scale;
      const h = it.img.height * it.scale;
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot * Math.PI/180);
      ctx.strokeRect(-w/2, -h/2, w, h);
      ctx.restore();
    }
  });
}

// マウスで選択・ドラッグ処理
let dragging = false;
let dragOffset = {x:0,y:0};
canvas.addEventListener('mousedown', (e) => {
  const pos = getMousePos(e);
  if (!isFinite(pos.x) || !isFinite(pos.y)) return; // 追加: 不正な座標は無視
  // 画像の上から順に（前面が最後）ヒットテスト -> reverse iterate
  for(let i = items.length-1; i>=0; i--){
    const it = items[i];
    if(!it.visible || !it.img || it.fixed) continue; // fixed は選択不可（例：ベース）
    if(hitTest(it, pos)){
      activeIndex = i;
      updateActiveUI();
      dragging = true;
      // offset in rotated/scaled coords
      dragOffset = {x: pos.x - it.x, y: pos.y - it.y};
      return;
    }
  }
  // 何も選択されなければ activeIndex = null
  activeIndex = null;
  updateActiveUI();
  redraw();
});
canvas.addEventListener('mousemove', (e) => {
  if(!dragging || activeIndex===null) return;
  const pos = getMousePos(e);
  if (!isFinite(pos.x) || !isFinite(pos.y)) return; // 追加: 不正な座標は無視
  const it = items[activeIndex];
  it.x = pos.x - dragOffset.x;
  it.y = pos.y - dragOffset.y;
  redraw();
});
canvas.addEventListener('mouseup', () => { dragging = false; });
canvas.addEventListener('mouseleave', () => { dragging = false; });

// ヒットテスト（矩形ベース。透過ピクセル判定は未実装）
function hitTest(it, pos){
  if(!it.img) return false;
  // 逆変換でローカル座標を求める
  const dx = pos.x - it.x;
  const dy = pos.y - it.y;
  const r = -it.rot * Math.PI/180;
  const lx = dx*Math.cos(r) - dy*Math.sin(r);
  const ly = dx*Math.sin(r) + dy*Math.cos(r);
  const w = it.img.width * it.scale;
  const h = it.img.height * it.scale;
  return (lx > -w/2 && lx < w/2 && ly > -h/2 && ly < h/2);
}

function getMousePos(e){
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (canvas.width/rect.width),
           y: (e.clientY - rect.top) * (canvas.height/rect.height) }; // rect.top に修正
}

// UI: スライダー連動
scaleInput.addEventListener('input', () => {
  if(activeIndex===null) return;
  items[activeIndex].scale = parseFloat(scaleInput.value);
  redraw();
});
rotateInput.addEventListener('input', () => {
  if(activeIndex===null) return;
  items[activeIndex].rot = parseFloat(rotateInput.value);
  redraw();
});

// 前面/背面/トグル/削除
bringFrontBtn.addEventListener('click', () => {
  if(activeIndex===null) return;
  const it = items.splice(activeIndex,1)[0];
  items.push(it);
  activeIndex = items.length-1;
  populateItemsList();
  redraw();
});
sendBackBtn.addEventListener('click', () => {
  if(activeIndex===null) return;
  const it = items.splice(activeIndex,1)[0];
  items.unshift(it);
  activeIndex = items.indexOf(it);
  populateItemsList();
  redraw();
});
toggleVisBtn.addEventListener('click', () => {
  if(activeIndex===null) return;
  items[activeIndex].visible = !items[activeIndex].visible;
  updateActiveUI();
  populateItemsList();
  redraw();
});
removeBtn.addEventListener('click', () => {
  if(activeIndex===null) return;
  if(items[activeIndex].fixed){ alert('このアイテムは削除できません'); return; }
  items.splice(activeIndex,1);
  activeIndex = null;
  populateItemsList();
  updateActiveUI();
  redraw();
});

// ダウンロード（合成）
downloadBtn.addEventListener('click', () => {
  // 一時canvasでレンダリング（現在のサイズで）
  const tmp = document.createElement('canvas');
  tmp.width = canvas.width; tmp.height = canvas.height;
  const tctx = tmp.getContext('2d');
  // 背景白
  tctx.fillStyle = '#fff';
  tctx.fillRect(0,0,tmp.width,tmp.height);
  items.forEach(it => {
    if(!it.visible || !it.img) return;
    tctx.save();
    tctx.translate(it.x, it.y);
    tctx.rotate(it.rot * Math.PI/180);
    tctx.scale(it.scale, it.scale);
    tctx.drawImage(it.img, -it.img.width/2, -it.img.height/2);
    tctx.restore();
  });
  const url = tmp.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url; a.download = 'kisekae.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
});

// sample list: 追加ボタン (右のパレット)
document.querySelectorAll('.add-sample').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    const src = btn.dataset.src;
    const name = btn.dataset.name || btn.textContent.trim() || id || ('item-' + Date.now());

    // 1) data-src があれば直接追加（外部URLやローカルパス） ← 優先
    if (src) {
      addItemToStage(src, name);
      return;
    }

    // 2) assets に登録済みキーがあれば従来動作
    if (id && assets[id]) {
      addItemFromAsset(id);
      return;
    }

    // 3) どちらもなければ警告
    alert('Asset not found: ' + id + '. (assets に登録されていない、かつ data-src がありません)');
  });
});

// items list (右側の一覧) を再作成
function populateItemsList(){
  itemsListEl.innerHTML = '';
  items.forEach((it, idx) => {
    const div = document.createElement('div');
    div.className = 'item-button';
    div.innerHTML = `<span>${it.name}</span><span style="opacity:${it.visible?1:0.4}">#${idx}</span>`;
    div.addEventListener('click', () => { if(it.fixed) return; activeIndex = idx; updateActiveUI(); redraw(); });
    itemsListEl.appendChild(div);
  });
}

// 選択UI更新
function updateActiveUI(){
  if(activeIndex===null){ activeName.textContent='（なし）'; scaleInput.value = 1; rotateInput.value = 0; return; }
  const it = items[activeIndex];
  activeName.textContent = it.name;
  scaleInput.value = it.scale;
  rotateInput.value = it.rot;
}

// アイテム追加（assets に定義済みの src を使う）
function addItemFromAsset(key){
  if(!assets[key]){ alert('Asset not found: ' + key); return; }
  const it = {
    id: key + '-' + Math.floor(Math.random()*10000),
    name: key,
    src: assets[key],
    x: canvas.width/2 + (Math.random()*40-20),
    y: canvas.height/2 + (Math.random()*40-20),
    scale: 0.9,
    rot: 0,
    visible: true
  };
  // load image then push
  const img = new Image();
  img.onload = () => { it.img = img; items.push(it); activeIndex = items.length-1; populateItemsList(); updateActiveUI(); redraw(); };
  img.src = it.src;
}

// --- 初期ロード ---
loadImagesForItems(() => {
  populateItemsList();
  updateActiveUI();
  redraw();
});

// --- 簡易 SVG dataURL 作成関数（サンプル用） ---
function createSVGDataURLBase(){
  // シンプルな人物シルエット（頭・体）
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='380' height='700' viewBox='0 0 380 700'>
    <rect width='100%' height='100%' fill='transparent'/>
    <g fill='#e9dfff'>
      <ellipse cx='190' cy='90' rx='70' ry='70'/>
      <rect x='120' y='150' width='140' height='400' rx='60' />
    </g>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function createSVGDataURLDress(color, w=380, h=420){
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>
    <rect width='100%' height='100%' fill='transparent'/>
    <path d='M50 60 C120 20 260 20 330 60 L300 360 C260 420 120 420 80 360 Z' fill='${color}' stroke='#b84a6f' stroke-width='3'/>
    <circle cx='160' cy='150' r='6' fill='#fff' opacity='0.6'/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function createSVGDataURLJacket(color, w=380, h=380){
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>
    <rect width='100%' height='100%' fill='transparent'/>
    <path d='M60 40 L320 40 L300 300 L200 320 L100 300 Z' fill='${color}' stroke='#1029a8' stroke-width='4'/>
    <rect x='140' y='90' width='20' height='50' fill='#fff' opacity='0.9'/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function createSVGDataURLSkirt(color, w=380, h=240){
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>
    <rect width='100%' height='100%' fill='transparent'/>
    <path d='M40 0 L340 0 C300 140 240 200 190 200 C140 200 80 140 40 0 Z' fill='${color}' stroke='#ca6aa9' stroke-width='3'/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function addItemToStage(imgPath, name) {
  const it = {
    id: name + '-' + Math.floor(Math.random()*10000),
    name: name,
    src: imgPath,
    x: canvas.width/2 + (Math.random()*40-20),
    y: canvas.height/2 + (Math.random()*40-20),
    scale: 0.9,
    rot: 0,
    visible: true
  };
  const img = new Image();
  img.onload = () => {
    it.img = img;
    items.push(it);
    activeIndex = items.length - 1;
    populateItemsList();
    updateActiveUI();
    redraw();
  };
  img.src = imgPath;
}

// DOM取得
const colorSelect = document.getElementById("colorSelect");
const itemSelect = document.getElementById("itemSelect");
const addClothesBtn = document.getElementById("addClothes");

// 色ごとのアイテム定義
const itemsByColor = {
  pink: [
    { value: "skirt", label: "スカート" , img: "assets/pink_skirt.png"},
    { value: "jacket", label: "ジャケット" }
  ],
  ao: [
    { value: "skirt", label: "スカート" },
    { value: "jacket", label: "ジャケット" }
  ],
  kuro: [
    { value: "skirt", label: "スカート" },
    { value: "shirt", label: "シャツ" },
    { value: "pants", label: "パンツ" }
  ],
  siro: [
    { value: "tops", label: "トップス"}
  ]
};

// 色が変わったらアイテムを絞り込み
colorSelect.addEventListener("change", () => {
  const color = colorSelect.value;
  itemSelect.innerHTML = ""; // 初期化

  if (color && itemsByColor[color]) {
    itemsByColor[color].forEach(item => {
      const option = document.createElement("option");
      option.value = item.value;
      option.textContent = item.label;
      option.dataset.img = item.img; // 画像パスを埋め込み
      itemSelect.appendChild(option);
    });
  } else {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "-- 先に色を選んでください --";
    itemSelect.appendChild(option);
  }
});

// 「表示」ボタンを押したらCanvasに追加
addClothesBtn.addEventListener("click", () => {
  const selectedOption = itemSelect.options[itemSelect.selectedIndex];
  if (!selectedOption || !selectedOption.dataset.img) {
    alert("色とアイテムを選んでください");
    return;
  }

  const imgPath = selectedOption.dataset.img;
  const item = selectedOption.value;
  const color = colorSelect.value;

  // Canvas追加処理を呼び出す
  addItemToStage(imgPath, `${color}_${item}`);
});



const categorySelect = document.getElementById("categorySelect");
const imageGallery = document.getElementById("imageGallery");



// データ定義（色 → カテゴリ → アイテム一覧） — 名前を itemsDB に統一
const itemsDB = {
  pink: {
    skirt: [
      { name: "ピンクスカート", img: "assets/pink_skirt.png" },
      { name: "バックリボンパールチュールティアードスカパン(NOEMIE)", img: "https://itemimg-plm.adss-sys.com/itemimg/PL030/A0PL0000OLRI/01_001-750.jpg" }
    ],
    tops: [
      { name: "ポイントリボン肩あきモールニット(Honey Cinnamon)", img: "https://bunnyapartment.com/wp-content/uploads/2024/12/HC244KT1224-9.jpg?resize=1280,1536" }
    ]
  },
  ao: {
    tops: [
       { name: "レイヤードケーブルニット", img: "assets/250424_pium_products-214.png" }
    ]
  },
  kuro: {
    shirt: [
      { name: "LIZLISA スカパン", img: "assets/lizlisa253-5114-0-s-01-pl.png" }
    ],
    pants: [
      { name: "bicolor doll race pants black(dependoll)", img: "https://dependoll.jp/cdn/shop/files/IMG_6442.jpg?v=1750410803&width=1200" }
    ]
  },
  siro: {
    tops: [
      { name: "ハートのブラウス(Ank Rouge)", img: "https://itemimg-aws.adss-sys.com/itemimg/AL040/A0AL0000PFFZ/03_005-432.jpg" }
    ]
  }
};

// カラー選択 → カテゴリ更新（1回だけ登録）
function refreshCategoryOptions(){
  const color = colorSelect.value;
  categorySelect.innerHTML = "<option value=''>-- 選択 --</option>";
  imageGallery.innerHTML = "";
  if (itemsDB[color]) {
    Object.keys(itemsDB[color]).forEach(cat => {
      const option = document.createElement("option");
      option.value = cat;
      option.textContent = cat;
      categorySelect.appendChild(option);
    });
  }
}
colorSelect.removeEventListener && colorSelect.removeEventListener('change', refreshCategoryOptions); // 安全対策（古いリスナが残る場合）
colorSelect.addEventListener("change", refreshCategoryOptions);

// カテゴリ選択 → ギャラリー描画（クリック時一度だけ addItemToStage を呼ぶ）
categorySelect.addEventListener("change", () => {
  const color = colorSelect.value;
  const category = categorySelect.value;
  imageGallery.innerHTML = "";

  if (itemsDB[color] && itemsDB[color][category]) {
    itemsDB[color][category].forEach(item => {
      const img = document.createElement("img");
      img.src = item.img;
      img.alt = item.name;
      img.title = item.name;
      // クリックで一度だけ追加（ここでのみ登録）
      img.addEventListener("click", () => {
        addItemToStage(item.img, item.name);
      });
      imageGallery.appendChild(img);
    });
  }
});


