export const SAMPLE_FILENAME = 'welcome-sample.md';

export const SAMPLE_MARKDOWN = `# 歡迎使用 simple-md

這是一款受 **Typora** 啟發的極簡即時預覽 Markdown 編輯器。點擊任意段落即可檢視並編輯 Markdown 原始碼，移開游標後自動恢復乾淨的排版預覽；所有編輯內容都會即時自動儲存在瀏覽器中，重新整理也不會遺失。

> **小提示：** 按下 \`Ctrl + /\`（macOS 為 \`Cmd + /\`）可隨時在「即時預覽」與「原始碼模式」之間切換，也可以直接將本機的 \`.md\` 檔案拖曳到視窗中匯入。

---

## 一、標題層級（H1 至 H6）

Markdown 支援六層標題，點擊下方任一標題行即可看到原始的 \`#\` 標記：

# 第一級標題（H1）
## 第二級標題（H2）
### 第三級標題（H3）
#### 第四級標題（H4）
##### 第五級標題（H5）
###### 第六級標題（H6）

---

## 二、文字樣式與行內語法

在段落中可以自由組合各種行內格式：

- 使用 **粗體文字**（\`Ctrl/Cmd + B\`）強調關鍵重點。
- 使用 *斜體文字*（\`Ctrl/Cmd + I\`）標示術語或語氣。
- 使用 ***粗斜體文字*** 同時呈現強調與斜體效果。
- 使用 ~~刪除線文字~~ 標記已過時或捨棄的內容。
- 使用 \`const mode = 'live-preview'\` 等 \`行內程式碼\`（\`Ctrl/Cmd + E\`）呈現變數與指令。

---

## 三、連結與圖片

你可以插入外部連結，例如參考 [Markdown Guide 官方指南](https://www.markdownguide.org/) 或 [GitHub Flavored Markdown 規格](https://github.github.com/gfm/)。點擊連結即可編輯原始語法，或按住 \`Ctrl/Cmd\` 點擊開啟網頁。

下方是一張內嵌 SVG 示意圖（離線也能完整顯示，點擊圖片即可檢視並修改 \`![alt](url)\` 語法）：

![simple-md 即時預覽工作流程示意圖](data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2ODAiIGhlaWdodD0iMjIwIiB2aWV3Qm94PSIwIDAgNjgwIDIyMCI+CiAgPGRlZnM+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9ImJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+CiAgICAgIDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiNmOGZhZmMiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjZjFmNWY5Ii8+CiAgICA8L2xpbmVhckdyYWRpZW50PgogIDwvZGVmcz4KICA8cmVjdCB3aWR0aD0iNjgwIiBoZWlnaHQ9IjIyMCIgcng9IjEyIiBmaWxsPSJ1cmwoI2JnKSIgc3Ryb2tlPSIjZTJlOGYwIiBzdHJva2Utd2lkdGg9IjEuNSIvPgogIDx0ZXh0IHg9IjM0MCIgeT0iNDIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJJbnRlciwgTm90byBTYW5zIFRDLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjE1IiBmb250LXdlaWdodD0iNjAwIiBmaWxsPSIjMWUyOTNiIj5zaW1wbGUtbWQg5Y2z5pmC6aCQ6Ka95bel5L2c5rWB56iLPC90ZXh0PgogIDxyZWN0IHg9IjQ0IiB5PSI3MiIgd2lkdGg9IjE3MCIgaGVpZ2h0PSI5NiIgcng9IjgiIGZpbGw9IiNmZmZmZmYiIHN0cm9rZT0iI2NiZDVlMSIgc3Ryb2tlLXdpZHRoPSIxLjIiLz4KICA8dGV4dCB4PSIxMjkiIHk9IjEwNiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkpldEJyYWlucyBNb25vLCBtb25vc3BhY2UiIGZvbnQtc2l6ZT0iMTMiIGZpbGw9IiMyNTYzZWIiPiMjIOaSsOWvq+iqnuazlTwvdGV4dD4KICA8dGV4dCB4PSIxMjkiIHk9IjEzMCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkludGVyLCBOb3RvIFNhbnMgVEMsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTIiIGZpbGw9IiM2NDc0OGIiPum7nuaTiuauteiQveebtOaOpee3qOi8rzwvdGV4dD4KICA8dGV4dCB4PSIxMjkiIHk9IjE0OCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkludGVyLCBOb3RvIFNhbnMgVEMsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTEiIGZpbGw9IiM5NGEzYjgiPumhr+ekuiBNYXJrZG93biDmqJnoqJg8L3RleHQ+CiAgPHBhdGggZD0iTTIyNiAxMjAgTDI1MiAxMjAiIHN0cm9rZT0iIzk0YTNiOCIgc3Ryb2tlLXdpZHRoPSIxLjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwb2x5Z29uIHBvaW50cz0iMjUyLDExNSAyNjIsMTIwIDI1MiwxMjUiIGZpbGw9IiM5NGEzYjgiLz4KICA8cmVjdCB4PSIyNzIiIHk9IjcyIiB3aWR0aD0iMTM2IiBoZWlnaHQ9Ijk2IiByeD0iOCIgZmlsbD0iI2VmZjZmZiIgc3Ryb2tlPSIjYmZkYmZlIiBzdHJva2Utd2lkdGg9IjEuMiIvPgogIDx0ZXh0IHg9IjM0MCIgeT0iMTE0IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iSW50ZXIsIE5vdG8gU2FucyBUQywgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxMyIgZm9udC13ZWlnaHQ9IjYwMCIgZmlsbD0iIzFkNGVkOCI+5ri45qiZ56e76ZaLPC90ZXh0PgogIDx0ZXh0IHg9IjM0MCIgeT0iMTM4IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iSW50ZXIsIE5vdG8gU2FucyBUQywgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxMiIgZmlsbD0iIzNiODJmNiI+5Y2z5pmC5riy5p+T5o6S54mIPC90ZXh0PgogIDxwYXRoIGQ9Ik00MTggMTIwIEw0NDQgMTIwIiBzdHJva2U9IiM5NGEzYjgiIHN0cm9rZS13aWR0aD0iMS44IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8cG9seWdvbiBwb2ludHM9IjQ0NCwxMTUgNDU0LDEyMCA0NDQsMTI1IiBmaWxsPSIjOTRhM2I4Ii8+CiAgPHJlY3QgeD0iNDY2IiB5PSI3MiIgd2lkdGg9IjE3MCIgaGVpZ2h0PSI5NiIgcng9IjgiIGZpbGw9IiNmZmZmZmYiIHN0cm9rZT0iI2NiZDVlMSIgc3Ryb2tlLXdpZHRoPSIxLjIiLz4KICA8dGV4dCB4PSI1NTEiIHk9IjEwNiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkludGVyLCBOb3RvIFNhbnMgVEMsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTUiIGZvbnQtd2VpZ2h0PSI3MDAiIGZpbGw9IiMwZjE3MmEiPuS5vua3qOmWseiugOaqouimljwvdGV4dD4KICA8dGV4dCB4PSI1NTEiIHk9IjEzMCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkludGVyLCBOb3RvIFNhbnMgVEMsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTIiIGZpbGw9IiM2NDc0OGIiPumaseiXj+WOn+Wni+iqnuazleespuiZnzwvdGV4dD4KICA8dGV4dCB4PSI1NTEiIHk9IjE0OCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkludGVyLCBOb3RvIFNhbnMgVEMsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTEiIGZpbGw9IiM5NGEzYjgiPuiHquWLleWEsuWtmOiHs+eAj+imveWZqDwvdGV4dD4KICA8dGV4dCB4PSIzNDAiIHk9IjE5OCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkludGVyLCBOb3RvIFNhbnMgVEMsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTEiIGZpbGw9IiM5NGEzYjgiPuaPkOekuu+8mum7nuaTiumAmeW8teWclueJh+WNs+WPr+aqouimluS4pue3qOi8r+WclueJh+eahCBNYXJrZG93biDoqp7ms5U8L3RleHQ+Cjwvc3ZnPg==)

---

## 四、引用區塊（含巢狀引用）

> 好的寫作工具應該退居幕後，讓專注力完全留在文字本身。
>
> > 巢狀引用適合用來補充背景說明、摘錄原文段落，或是記錄延伸思考。
> >
> > > 即使是第三層引用，也能維持清晰俐落的視覺層次。

---

## 五、清單與待辦事項

### 無序清單（支援多層巢狀）

- 即時所見即所得編輯體驗
  - 單行觸發原始碼展開
  - 游標離開立即恢復預覽
- 完整本機檔案管理
  - 新增空白文件與重新命名
  - 匯入與匯出標準 \`.md\` 檔案

### 有序清單（支援多層巢狀）

1. 點擊上方檔名即可重新命名目前文件
2. 在編輯區自由撰寫 Markdown 內容
   1. 使用快捷鍵快速套用粗體、斜體或連結
   2. 隨時點擊工具列切換淺色與深色主題
3. 完成後點擊「匯出」或按下 \`Ctrl/Cmd + S\` 下載 \`.md\` 檔案

### 互動式待辦清單（可直接點擊勾選）

- [x] 開啟 simple-md 體驗即時預覽排版
- [x] 試著點擊任一行標題檢視 Markdown 原始碼
- [ ] 點擊此核取方塊直接切換完成狀態
- [ ] 切換深色主題，感受低干擾炭灰寫作空間

---

## 六、程式碼區塊（支援語法高亮）

點擊程式碼區塊內部即可展開上下圍欄（\`\`\`\` \`\`\` \`\`\`\`）與語言標籤進行編輯：

\`\`\`typescript
interface DocumentNote {
  filename: string;
  content: string;
  updatedAt: Date;
}

function summarizeNote(note: DocumentNote): string {
  const lines = note.content.split('\\n').length;
  return \`\${note.filename}（共 \${lines} 行）\`;
}

console.log(summarizeNote({
  filename: 'welcome-sample.md',
  content: '# Hello simple-md',
  updatedAt: new Date(),
}));
\`\`\`

\`\`\`python
def word_frequency(text: str) -> dict[str, int]:
    """統計文字中各詞彙的出現次數。"""
    counts: dict[str, int] = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return counts

print(word_frequency("simple markdown editor simple preview"))
\`\`\`

---

## 七、Markdown 表格（支援對齊方式）

點擊任意儲存格即可編輯該格 Markdown 原始碼，離開後自動恢復行內排版（支援 \`Tab\` / 方向鍵 / \`Ctrl+Enter\` 新增列 / \`Esc\` 離開；移至表格上方可使用懸浮工具列調整對齊、增刪行列，或從上方工具列「表格」快速插入新表格）：

| 功能項目 | 快捷鍵 / 操作方式 | 儲存與同步狀態 | 備註 |
| :--- | :---: | :---: | ---: |
| 粗體 / 斜體 | \`Ctrl/Cmd + B\` / \`I\` | 即時預覽 | 支援選取文字包裹 |
| 行內程式碼 | \`Ctrl/Cmd + E\` | 即時預覽 | 等寬字體呈現 |
| 插入連結 | \`Ctrl/Cmd + K\` | 即時預覽 | 自動帶入語法模板 |
| 原始碼模式 | \`Ctrl/Cmd + /\` | 偏好記憶 | 完整顯示所有符號 |
| 匯出 \`.md\` | \`Ctrl/Cmd + S\` | 本機下載 | 保留目前檔案名稱 |

---

現在就開始寫作吧！你可以直接修改這份範例，或點擊右上角「**新增**」開啟一份全新的空白文件。
`;
