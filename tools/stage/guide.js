const ideas = {
  stage: [
    ['Select a portrait or move with the arrow keys. Each agent opens in their original outfit.','顔写真か矢印キーでエージェントを選びます。最初は初期衣装で表示されます。','点选头像或用方向键切换代理人，默认显示原装。','點選頭像或用方向鍵切換代理人，預設顯示原始造型。'],
    ['Open Skins to try another outfit. The background colour comes from the artwork.','「衣装」で着替えると、背景も立ち絵に合わせた色に変わります。','点「皮肤」换装，背景配色会随立绘变化。','選擇「造型」即可更換服裝，背景配色也會隨之變化。'],
    ['Choose Ink or Paper for a coloured backdrop, or Classic for the dark logo pattern.','「インク」と「紙」は立ち絵に合わせた配色です。「元の背景」で暗いロゴ柄に戻せます。','「油墨」和「纸张」使用立绘配色，「经典」保留深色标志背景。','「油墨」和「紙張」使用立繪配色，「經典」保留深色標志背景。'],
    ['Use Art only to hide the picker. Select it again to bring the portraits back.','「立ち絵のみ」で一覧を隠します。もう一度押すと一覧に戻ります。','点「仅立绘」隐藏头像栏，再点一次即可恢复。','點選「僅立繪」隱藏頭像欄，再點一次即可恢復。']
  ],
  looks: [
    ['Open one outfit like a folding page. The other looks stay within reach.','選んだ衣装のページを見開きにし、ほかの衣装も端に残す。','像翻开折页一样展开选中的造型，其余造型仍可直接点选。','像翻開折頁一樣展開選中的造型，其余造型仍可直接點選。'],
    ['In Eye lines, stack the same portraits in horizontal strips. Tap an expression to open its page.','「目元」で表情を横長の帯に並べ、気になる一枚をタップして開く。','切到「眼神」，让不同造型的眼部特写上下排列。点选表情即可展开对应造型。','切到「眼神」，讓不同造型的眼部特寫上下排列。點選表情即可展開對應造型。'],
    ['Open Detail to inspect the selected outfit at its original resolution.','「拡大鏡」で選んだ衣装を原寸で確認できます。','在「细节」中以原始分辨率查看当前造型。','在「細節」中以原始分辨率查看目前造型。'],
    ['Pull the open image back to full length without giving up the neighboring face tabs.','両隣の顔を残したまま、選んだ一枚だけ全身表示に引く。','仅将当前造型切到全身视图，两侧继续显示面部特写。','僅將目前造型切到全身視圖，兩側繼續顯示面部特寫。']
  ],
  detail: [
    ['Pair a full illustration with a separate close-up, so a finger never covers the detail being inspected.','全体と拡大表示を分け、見たい部分が指で隠れないようにする。','将全图和特写分开放置，拖动时手指不会挡住细节。','將全圖和特寫分開放置，拖曳時手指不會擋住細節。'],
    ['Tap the percentage to switch between context at 50% and native pixels at 100%.','倍率をタップすると、広く見渡せる50%と原寸の100%が切り替わる。','轻点倍率，在 50% 的局部全貌与 100% 的原始像素之间切换。','輕點倍率，在 50% 的局部全貌與 100% 的原始像素之間切換。'],
    ['Return the frame to the eyes with Find face. Nudge it with the arrow keys or hold Shift for larger moves.','「顔に戻す」で枠を目元へ。矢印キーで微調整し、Shiftを押しながら大きく移動する。','点「回到面部」让取景框回到眼睛处。方向键微调，按住 Shift 加大步幅。','點選「回到面部」讓取景框回到眼睛處。方向鍵微調，按住 Shift 加大步幅。'],
    ['Swap ivory and black backing paper to check light hair, dark edges and translucent details.','生成りと黒の台紙を切り替え、髪や半透明の縁を見比べる。','切换米白和黑色底纸，检查浅发、深色轮廓和半透明边缘。','切換米白和黑色底紙，檢查淺發、深色輪廓和半透明邊緣。']
  ],
  pass: [
    ['Tilt the card to reveal a second outfit through fine strips, like a lenticular print. Both poses share an eye line.','カードを傾けると細い縞を通して別の衣装が現れる。目の位置を揃えて表情をつなぐ。','倾斜卡片，让另一套造型透过光栅细条显现。两套造型的眼睛保持对齐。','傾斜卡片，讓另一套造型透過光柵細條顯現。兩套造型的眼睛保持對齊。'],
    ['Enable Phone tilt and tip the screen in any direction to change outfits. Recenter resets the resting angle. Dragging restores manual control.','「端末の傾き」をオンにして、好きな方向に傾けると衣装が変わります。「基準を合わせる」で角度をリセット。ドラッグすると手動に戻ります。','开启「体感倾斜」后，向任意方向倾斜手机即可切换造型。点「重新校准」设置起始角度，拖动卡片可切回手动模式。','開啟「體感傾斜」後，向任意方向傾斜手機即可切換造型。點選「重新校准」設定起始角度，拖曳卡片可切回手動模式。'],
    ['Choose Print pass to open the visible outfit in Studio. Add a signature and save both sides as a PNG.','「パスを印刷」で表示中の衣装をスタジオに送ります。サインを入れて両面をPNGで保存できます。','点「打印通行证」将当前造型带到工作室，签名后即可将正反两面保存为 PNG。','點選「打印通行證」將目前造型帶到工作室，簽名後即可將正反兩面儲存為 PNG。'],
    ['Release the card to settle on the nearer print. Use the slider to hold any intermediate angle.','指を離すと近い絵に揃い、スライダーなら途中の角度を保てる。','松手后卡片自动停在较近的一面，用滑杆可以保留任意角度。','松手後卡片自動停在較近的一面，用滑桿可以保留任意角度。']
  ]
};
