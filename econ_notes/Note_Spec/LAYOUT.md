# 排版、元件與課堂互動

新章用現有 class。只有現有元件表達不了、且下一章也用得上時，才改共用 CSS。

## 1. 一頁的骨架（順序固定）

1. 頁眉 `.kicker`（版權／內部使用）
2. 章題 `h1`
3. 姓名／班別 `.meta`（兩欄輸入，列印用）
4. 目錄 `nav.toc`（節號連到 `#s…`）。執行期會被移到頂欄下一行，與工具列一起置頂。
5. **學習重點**（獨立 `section`，checkbox）
6. **各節** `<section id="s…">`
7. 可選：本章綜合小練習
8. **詞彙** `#sgl`

組裝器另外注入（不要寫進 body）：頂欄、點揭／畫筆提示、紙面框、SVG 畫層、加紙容器、分享面板。

## 2. 頂欄做甚麼（不要重做）

由左到右，語意固定：

| 控件 | 作用 |
|---|---|
| 返回首頁 | 帶當前 `lang` |
| 繁 / EN | 切換整頁 `.zh` / `.en` |
| 完整 / 填空 / 點揭 | 見下節 |
| 畫筆 / 加紙 | 書寫層；畫筆開才顯示色盤、擦膠、復原、清除 |
| 改字 | 只給已登入的老師帳號。選取字詞後可畫重點、做成填空或改字。改動存在這位老師的帳號。學生用自己的學號登入後，看到自己老師的筆記。經濟（`ch…`）和企會財（`bafs_…`）筆記要先登入作業角帳號才打開。WCS 筆記不經這道登入。 |
| 附加課本 | 只給已登入的老師。在正在看的位置寫入一段附加文字。拖動黃框標題，或按搬移再點新位置，可改放的地方。亦可改寫或刪除。文字存在這位老師的帳號，學生看得到。 |
| 開啟教具 | 該章 lab（metadata `lab`） |
| 書本練習 / 書本答案 | 打開 PDF 筆記器；無檔則隱藏整組 |
| 列印 / 分享 | 瀏覽器列印；截圖後系統分享或下載 |

每章一個獨立 `inkKey`（例如 `econ-ch02-ink-v1`），避免筆跡互蓋。換章不要沿用舊 key。

Query：`?lang=`、`?mode=blank|click`。完整模式不要帶 `mode`。

學生版（課堂代碼 HTMS）：ECON 各年級筆記顯示「完整」與「填空」，可切去完整版。點揭仍只給老師（bteacher，大小寫皆可）。書本答案預設不給學生。已登入的老師在該章按「向你的學生顯示書本答案」後，只有這位老師的學生看得到該章書本答案。其他老師的學生不受影響。老師可再按「向你的學生隱藏書本答案」收回。同一班對上多於一位老師時，學生先看不到書本答案。BAFS 學生版維持只有填空：字透明，底線留在 `.ans` 上。完整模式給老師核對，字看得見，下面是虛線。這條線必須落在已填好影印本的 R／UR 上，見 CONTENT.md「企會財：已填好影印本的填空」。

## 3. 三種閱讀模式

| 模式 | body class | 行為 |
|---|---|---|
| 完整 | （無） | 所有 `.ans` 可見，字下是虛線 |
| 填空 | `mode-blank` | `.ans` 文字透明、留下底線；不可點開 |
| 點揭 | `mode-click` | 預設同填空；點該格加 `.open` 顯示，再點藏起 |

畫筆開啟時不要處理點揭（避免搶點擊）。

填空／點揭時，官方框裡的答案要整段佔位（CSS 已處理），避免揭開前後把版面頂上來頂下去。

## 4. 畫筆、加紙、分享、列印

原則（實作已在共用 JS，新章不要改）：

- 墨水畫在筆記紙面座標的 SVG 上，跟文字同一層縮放。不要用蓋住視窗的 `position: fixed` canvas。
- 畫筆開：`touch-action: none`，不能 pinch-zoom、不能捲動當書寫。老師要放大請先關畫筆。
- 加紙：底部空白頁，有「空白頁 n」標籤；清除筆跡時空白頁保留。
- 分享：先選「目前畫面」或「整份筆記」，再系統分享（iPad 郵件）或下載。網站不代寄信。
- 列印：A4、隱藏頂欄／教具鈕／加紙區／分享；保留章節框線與填空底線；盡量不把 `.def` `.exam` `.tb-box` 表、圖、鏈從中間切斷。

PDF 課本練習是**另一頁**（`pdf_mark.html`），不是把 PDF 嵌進筆記。筆記頂欄只放連結。該頁用與作業角老師批改相同的畫筆台：畫筆／直線／圓、擦膠、放大、上一頁／下一頁。筆跡存在這部裝置（「儲存筆記」），也可下載含筆跡 PDF。教師頂欄可用「書本練習／書本答案」直接來回切；繁／EN 會改開同一份的對應語文 PDF。學生可在書本練習上書寫並儲存。答案鈕要等老師按「顯示書本答案給學生」後才出現；老師可再按「向學生隱藏書本答案」收回。

## 5. 元件目錄：何時用哪一個

選元件時先問教學功能，再寫 HTML。

### 5.1 語意框

| class | 左邊線／色 | 何時用 | 不要用來 |
|---|---|---|---|
| `.def` | 橙 | 教科書定義、必須背的核心句 | 長解說、例子 |
| `.exam` | 藍 | 應試攻略、判準、易混對照 | 普通說明 |
| `.warn` | 紅 | 用詞陷阱、禁止寫法 | 一般注意事項（那用 `.exam`） |
| `.eg` | 灰框 | 自創例子。標題用 `<strong class="lbl">`，寫情境，或寫「補充例子」／Additional examples | 官方欄目（用 `.tb-box`）；標題不要寫課堂例子／書例 |
| `.think` | 橙邊白底 | 例題拆解的解題思路 | 應試攻略本身 |
| `.tb-box.tb-quiz` | 藍底標 | 小測試或課堂小練習／生活案例 | 定義 |
| `.tb-box.tb-guided` | 橙底標 | 例題拆解 | 短選擇題 |
| `.tb-box.tb-public` | 紫底標 | 公開試題 | 校本練習 |

### 5.2 對照與流程

| class | 何時用 |
|---|---|
| `.two` > `.card` | 兩個對立或平行概念（可加 `.micro` / `.macro` 頂色，或只當雙欄） |
| `.flow` + `.chip` + `.arrow` | **一條直線**、步驟少、不分流。分類樹和雙向箭嘴不要塞進一條 `.flow` |
| `.chain` | **一分為二再匯合**。結構：上起因 chip → 中 `.chain-row` 兩欄 → 下匯合 chip。中間可用 `.chip-start` `.chip-cost` `.chip-will` `.chip-out` 區分角色，但角色是視覺提示，不能省略課本中間格 |
| `table` / `table.cmp` | 多列比較、數字、選項價值。表寬隨內容、在欄內水平置中；長表仍 `max-width:100%`。答案表 `.tb-ans` 滿寬（例題拆解用）。列標用 `th` 的比較表：列標靠左，數字置中。「或／及」格加 `.sep`。其餘 `th` 置中、`td` 靠左。**小練習／公開試題 `.tb-box` 內的計算比較（機會成本、貿易比率、貿易得益）同樣用 `table.cmp`**，不要改成一段「答案：A …；B …」 |
| `.illo` / `.illo-step` | 三步（或少數幾步）插圖敘事，中間 `.illo-arr`。兩格用 `.illo.pair`，直排用 `.illo.stack` 和 `.stack-arr`。標籤用 `.lbl`，中英各一 |
| `table.cmp.cols` | 左邊是項目、右邊兩欄才是內容（股票對債券、公有對私有）。項目欄約 22% 可換行，兩欄內容等寬、靠左、由上起排 |
| `table.cmp.split` | 優點對缺點這種沒有項目欄的兩欄表。左右各 50%、靠左、由上起排。不要讓字多的一邊佔走寬度，也不要把第二欄置中 |
| `table.cmp.ticks` | 小測試的勾選表。左邊句子換行，類型欄各約 15% 且表頭要完整看得見 |
| `.ans-line` / `.ans-why` | 對錯題一行一項。對或錯在 `.ans`。解釋在 `.ans-why`，填空和點揭 `display:none`，完整模式才出現 |
| `.scene` + `.cap` | 單圖 + 說明。對照兩句可用 `.scene-pair` |
| `.grid3` | 三格並排分類（窄屏變單欄）；題目用 `.ttl`，補充用 `.hint` |
| `.grid4` | 2×2 分類（窄屏變單欄） |

窄於筆記容器約 720px 時：`.two` `.illo` `.grid3` `.grid4` `.glossary` `.meta` 收成單欄。不要為某一章寫死寬度。

### 5.2.1 表的欄寬和答案分行

先看這一欄是不是重點，再定寬度。

- 應試攻略裡的書本比較表不要套「最後一欄固定 32% 並置中」。編號欄只留編號的寬度，說明靠左貼着編號。
- 有項目欄的比較表用 `table.cmp.cols`。項目名稱可以換成兩行，不要 `white-space:nowrap` 把「清盤時取回資本的優先次序」撐成一整欄。
- 優點／缺點用 `table.cmp.split`，兩邊一樣寬。
- 勾選表用 `table.cmp.ticks`。表要 `width:100%` 和 `table-layout:fixed`，五個類型欄都留在題框裡。
- 例題拆解的建議答案用 `table.tb-ans`。句子、點列和「答案結構」都靠左。
- 小測試若是（a）（b）（c）加解釋：每個字母一行。`.ans` 只包「正確／錯誤」或「True／False」。後面那句解釋用 `.ans-why`。填空和點揭不顯示解釋，老師按完整模式才一齊出現。不要把整段答案放進一個 `.ans`。
- 分流圖的 X、Y 或箭嘴名稱放在線的旁邊，量過不要壓到線上。

### 5.3 表與選擇語意（比較「選了哪項」時）

| class | 意思 |
|---|---|
| `.chosen` / `.tag.chosen` | 當下選了的方案 |
| `.forgone` / `.tag.forgone` | 被放棄且構成成本的那項 |
| `.other-opt` / `.tag.other` | 其他未構成成本的選項 |
| `td.lower` + `.cost-low` | 較低成本／較佳那格 |
| `.val-shift` | 數字或價值改變，需要學生看見「動了」 |
| `.keep-note` | 表下短註，提醒「這一格不要算進去」之類 |

沒有「選了／放棄了」語意的普通表，不要硬套這些 class。

課本例子的表用 `table.cmp` 照該語文書排：欄名、單位、每一行數字都留住。不要收成一句，不要漏行。解釋句跟 CONTENT.md「課本例子裡的表和解釋」。筆記有某一節，該節的例子、表和分點都留在那一節，不要整段刪掉，也不要用課堂例子換掉。

### 5.4 其他

| class | 何時用 |
|---|---|
| `.tool-link` + `data-tool` | 跳到該章 lab 的某個 hash。正文裡放在剛教完的概念後 |
| `.check` | 學習重點 checkbox |
| `.glossary` | 章末詞彙兩欄 |
| `.q` / `.mark` / `.why` / `.tb-ans` | 練習題結構。選擇題 A–D 用 `<br>` 分行。`.tb-box` 內的計算比較用 `table.cmp`，不要把 OC／TOT／得益堆在 `.why` 一句 |
| `.rank-opts` | 需要學生排序的選項清單 |
| `.case-q` | 案例裡要學生先停下來回答的問句 |
| `.paper-sheet` | 只由「加紙」腳本產生，不要手寫進 body |

## 6. HTML 骨架範例（內容是假的）

定義：

```html
<div class="def">
  <p class="zh" style="margin:0"><span class="bk">術語</span>是<u class="bk">間線的詞</u>。</p>
  <p class="en" hidden style="margin:0"><span class="bk">Term</span> is the <u class="bk">underlined words</u>.</p>
</div>
```

定義句跟該語文書原樣。`span.bk` 是經濟科書上的粉紅色術語。`u.bk` 是書上的間線，只包實際畫了線的那幾個字。兩者在完整、填空、點揭都要看得見。不要把這兩種字包進 `.ans`。企會財影印本的紅字和紅間線用 `.ans`，見 CONTENT.md。

補充例子（標題寫情境；沒有情境名才用「補充例子」／Additional examples）：

```html
<div class="eg">
  <strong class="lbl"><span class="zh">短題</span><span class="en" hidden>Short title</span></strong>
  <p class="zh">香港中四情境。……</p>
  <p class="en" hidden>HK Form 4 setting. …</p>
</div>
```

選擇題題幹（A–D 各佔一行；禁止同一行用全形空格串選項）：

```html
<p class="zh">題目……<br>A. ……<br>B. ……<br>C. ……<br>D. ……</p>
<p class="en" hidden>Stem…<br>A. …<br>B. …<br>C. …<br>D. …</p>
```

`.tb-box` 內計算答案表（先準則、再 `table.cmp`、必要時結論）：

```html
<p class="zh">答案：互惠範圍是 <span class="ans wide">1Y &lt; 1X &lt; 2Y</span>。</p>
<p class="en" hidden>Answer: the mutually beneficial range is <span class="ans wide">1Y &lt; 1X &lt; 2Y</span>.</p>
<table class="cmp">
  <thead>
    <tr>
      <th></th>
      <th><span class="zh">1X 的機會成本</span><span class="en" hidden>OC of 1X</span></th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th><span class="zh">甲國</span><span class="en" hidden>Country A</span></th>
      <td><span class="ans">1Y</span></td>
    </tr>
    <tr>
      <th><span class="zh">乙國</span><span class="en" hidden>Country B</span></th>
      <td><span class="ans">2Y</span></td>
    </tr>
  </tbody>
</table>
<p class="zh">一句結論（如需要）。</p>
<p class="en" hidden>A short concluding sentence if needed.</p>
```

分類樹、雙向箭嘴和剔除法用 `.scene` 的 SVG，或用多行 `.flow` 的格子（剔除的一格用 `<s>`）。格子文字跟該語文書，中英各一組。不要把一棵樹收成「A → B、C → D、E」。

直線流程：

```html
<div class="flow">
  <span class="chip">A</span><span class="arrow">→</span>
  <span class="chip">B</span><span class="arrow">→</span>
  <span class="chip">C</span>
</div>
```

分叉鏈（格子文字跟該語文書，這裡只示結構）：

```html
<div class="chain">
  <span class="chip chip-start">起因</span>
  <div class="chain-arrs chain-row"><span>↓</span><span>↓</span></div>
  <div class="chain-row">
    <span class="chip chip-cost">左：機制</span>
    <span class="chip chip-cost">右：機制</span>
  </div>
  <div class="chain-arrs chain-row"><span>↓</span><span>↓</span></div>
  <div class="chain-row">
    <span class="chip chip-will">左：中間意欲／狀態</span>
    <span class="chip chip-will">右：中間意欲／狀態</span>
  </div>
  <div class="chain-arr">↓</div>
  <span class="chip chip-out">匯合結果</span>
</div>
```

教具鈕：

```html
<a class="tool-link" data-tool="widget-id" href="#">
  <span class="zh">教具：短名</span><span class="en" hidden>Lab: short name</span>
</a>
```

`href` 會被筆記腳本改成 `lab?lang=…#widget-id`。`data-tool` 必須等於 lab 裡的工具 id。

單圖：

```html
<div class="scene">
  <img src="img/chXX-topic.jpg" alt="" width="640" height="360">
  <p class="cap"><span class="zh">說明</span><span class="en" hidden>Caption</span></p>
</div>
```

`alt` 可空（說明已在 `.cap`）。寬高只作版面提示；實際高度受 `--illo-max-h` 限制，避免一張圖吃掉半屏。

### SVG 曲線圖

課本的線圖用 SVG 重畫，不要貼掃描圖。說明放在 `.cap`，不燒進圖。

曾出現的錯：先挑一組「好看」的橫虛線 y 和直虛線 x，再畫一條不過那個角的斜線。虛線轉角浮在曲線外面，數量標籤的左緣貼在直虛線上而不是置中，價格數字也沒有對準橫線。看原始碼看不出來，投影才見跑位。

畫的時候：

1. **先定直線，再放讀數。** 用線上兩個點（或一點加斜率）寫出直線。圓點、橫虛線、直虛線的交點必須是這條線上的點。橫線的 y 和直線的 x 不能各挑各的。每個交點加一個小圓，方便核對。
2. **標籤釘在刻度上，不要把文字起點放在刻度上。**
   - 價格：`text-anchor="end"`、`dominant-baseline="middle"`，數字的中線對齊橫虛線，靠在 Y 軸左側。
   - 數量：`text-anchor="middle"`，置中在直虛線正下方。
   - 曲線名（D、D₀、D₁）放在線末端外側，不要壓在線上。
   - 軸名不要撞箭頭。Y 軸名在箭頭上方置中；X 軸名在箭頭右外側。
3. **移動和平移不要畫錯。** 同一條曲線上的價格變動是移動：一條線、兩個點。整條需求左右移才畫兩條線。平移箭嘴用水平線加獨立三角，同一 y，放在兩線中間的空隙；不要貼在終點曲線上，也不要用斜箭。
4. **變了的軸要有方向箭嘴。** 價格或數量有兩個讀數、而且數值變了，就要畫一枝由原來讀數指向新讀數的箭嘴。該軸沒有變（平移圖裡價格維持一條水平線）就不要在那條軸加箭嘴。價格箭嘴放在數字左方、垂直；數量箭嘴放在 Q 標籤下方、水平。不要與標籤同一條線，不要穿過文字。
5. **雙語用兩組，隱藏其中一組。** `<g class="zh">` 與 `<g class="en" hidden>`。共用 CSS 會把當前看不見的語文收起。不要疊兩組沒有 `hidden` 的 `<text>`，否則中英一起出現。不要為了單章標籤去改 `notes.css`，除非瀏覽器裡看見是這條規則把字移走。
6. **字級是 CSS 像素，不是 viewBox 單位。** `.scene svg` 最寬 640px，`text` 是 12px。`viewBox` 寬度用 640，滿寬時 1 單位大約等於 1px，才留得出字的空位。軸和標籤之間留白。
7. **箭嘴和曲線分色。** 平移箭嘴和軸箭嘴用深色（#0f172a），不要跟終點曲線同色。AD₂ 不要用近橙紅（會跟 SRAS 撞色）。緊縮 AD 用紫（#7c3aed），SRAS 用橙（#ea580c）。

交貨前用本機 http 打開該節，繁和 EN 各看一次：虛線轉角落在曲線上、圓點在交點、數量在直虛線正下方、價格在橫虛線上、變了的軸有指向新讀數的箭嘴、軸名不撞箭、曲線名不壓線、沒有中英同時出現。

## 7. Markdown 方言（新章若用 `.md`）

組裝器認得：

- 標題：`## 2.1 中文 | English {#s21}`（`h2` 開新 `section`）
- 段：`zh:` / `en:` 成對
- `:::def` `:::exam` `:::warn` `:::eg` 內用 `zh:` / `en:`
- `:::drill 2.1` 內多個 `:::q`，欄位：`mark_zh` `mark_en` `q_zh` `q_en` `a_zh` `a_en` `why_zh` `why_en`
- `[[答案]]`、`[[wide: 長答案]]`、`**粗體**`
- `:::html`：複雜表、插圖、`.chain`、官方 `.tb-box` 用這個貼 HTML

官方欄目、分叉鏈、多列表 **用 `:::html`**，不要硬用 drill 方言去模擬。

`draft: true` 的 md 不會輸出。複製 starter 後要刪掉。

## 8. 視覺常數（不要章內覆寫）

共用色：主色藍、定義橙、警告紅、成功綠、公開試題紫。背景淺灰、卡片白、字深 slate。圓角約 12px。正文字級跟系統 UI 字型、行高約 1.7。

頂欄橫向可捲，不要改成多行大漢堡選單，除非老師要求改全站。
