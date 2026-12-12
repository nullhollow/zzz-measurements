import {t} from './shared.js';

export function ideas(){
  return {
    tuner:[
      t('Drag along a centimetre scale. Each spike shows how many agents share that measurement.','目盛りをドラッグ。線が長いほど同じ値の人が多くなります。','拖动厘米刻度，竖线越高，测量值相同的代理人越多。','拖曳釐米刻度，豎線越高，測量值相同的代理人越多。'),
      t('Release between marks to snap to the closest agent. The large portrait loads only when you stop.','指を離すと一番近い値に合い、その人の立ち絵を読み込みます。','松手后自动吸附到最近的数值，停稳再加载大图。','松手後自動吸附到最近的數值，停穩再載入大圖。'),
      t('Choose another face in the highlighted group to explore a tie without moving the needle.','同じ値の顔写真を選ぶと、針を動かさずに切り替えられます。','点选同一刻度下的其他头像，比较数值相同的代理人。','點選同一刻度下的其他頭像，比較數值相同的代理人。'),
      t('Pin one agent. The reference notch stays on the scale while the gap updates.','一人を基準に固定すると、目盛りに印が残り、差が更新されます。','固定一位代理人，刻度上会保留基准标记，并实时显示差值。','固定一位代理人，刻度上會保留基准標記，並實時顯示差值。'),
      t('Change the measurement to rearrange the strip around the same person.','項目を変えると、選択中の人を中心に並び替わります。','切换测量项目，头像带会围绕当前代理人重新排列。','切換測量項目，頭像帶會圍繞目前代理人重新排列。')
    ],
    wardrobe:[
      t('Drag the seam to reveal the second outfit over the first.','境目を動かすと、別の衣装が現れます。','拖动分界线，逐渐揭开另一套服装。','拖曳分界線，逐漸揭開另一套服裝。'),
      t('Align the eyes to compare expressions and accessories across different poses.','目の位置を揃えて、ポーズの違う立ち絵でも表情や小物を見比べられます。','对齐眼睛，在不同姿势间比较表情与配饰。','對齊眼睛，在不同姿勢間比較表情與配飾。'),
      t('Hold the original button to peek at the first look, then release to restore the split.','ボタンを押している間だけ元の衣装を表示。離すと比較に戻ります。','按住按钮暂看原装，松手恢复之前的对比位置。','按住按鈕暫看原始造型，松手恢復之前的比較位置。'),
      t('Switch to two full portraits when the silhouettes are too different to overlap.','形の違う衣装は、並べて全身を見比べられます。','轮廓差异较大时，切换到并排全身视图。','輪廓差異較大時，切換到並排全身視圖。'),
      t('Take the look on the right straight to Agent Pass.','右側の衣装をそのままパスに使えます。','将右侧的装扮直接印在代理人证上。','將右側的裝扮直接印在代理人證上。')
    ],
    finish:[
      t('Change a measurement and watch four portrait panels trade places.','項目を変えると、4枚の立ち絵が順位に合わせて移動します。','切换测量项目，四幅立绘会按名次交换位置。','切換測量項目，四幅立繪會按名次交換位置。'),
      t('Select a panel to inspect all five values without losing the lineup.','一人を選ぶと、並びを保ったまま5項目が読めます。','点选立绘，在保留阵容的同时查看五项数据。','點選立繪，在保留陣容的同時查看五項資料。'),
      t('Trace one person’s rank across the five measurements. Ties meet and missing values break the line.','5項目の順位を線で追えます。同順位は重なり、欠測は線が途切れます。','追踪同一人在五个项目上的名次。并列时线条相交，缺失处断开。','追蹤同一人在五個項目上的名次。並列時線條相交，缺失處斷開。'),
      t('Build a close contest from the three nearest values in the roster.','測定値が近い3人を呼び出して並べます。','一键找出测量值最接近的三人，组成对比阵容。','一鍵找出測量值最接近的三人，組成比較陣容。'),
      t('Send the four agents to the existing comparison tray in their current order.','今の並びで4人を比較トレイに送れます。','把四人按当前顺序送到网站的对比栏。','把四人按目前順序送到網站的比較欄。')
    ],
    pass:[
      t('Pick a print colour. The front and back change together.','印刷色を選ぶと表裏が一緒に変わります。','选择印刷色，卡片正反面同步更新。','選擇印刷色，卡片正反面同步更新。'),
      t('Flip the pass to see the full illustration and outfit name.','裏返すと、衣装名とイラスト全体が見られます。','翻到背面，欣赏完整立绘和服装名称。','翻到背面，欣賞完整立繪和服裝名稱。'),
      t('Move across the pass to catch a glint on its surface. The light stays out of the exported file.','ポインターに合わせて光沢が動きます。保存時には光沢を外します。','移动指针让卡面反光，导出时保留干净的画面。','移動指針讓卡面反光，匯出時保留乾淨的畫面。'),
      t('Sign the pass and see the lettering set directly on the print.','サインを入れると、その場で券面に反映されます。','输入署名，文字会实时印在卡面上。','輸入署名，文字會實時印在卡面上。'),
      t('Print once for a two-sided, lossless PNG with the artwork credit included.','表裏とイラストのクレジットを1枚のPNGに保存できます。','一键导出无损 PNG，包含正反面和立绘署名。','一鍵匯出無損 PNG，包含正反面和立繪署名。')
    ]
  };
}
