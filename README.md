# iPhone Jan 27 — Performance iPhone & iPad (Retail WW)

Dashboard ติดตามยอดขาย iPhone / iPad เทียบ Target by Brand Jan'27 (หน้า Dec26 และ Challenge 5–11 Dec ซ่อนไว้ในเมนู ⋯)

---

## (เดิม) iPhone Dec Challenge — Daily Tracker (WW · 5–11 Dec 2026)

Dashboard ติดตามยอดขาย iPhone ช่วง Game Plan 5–11 Dec 2026

- **Weekend (5–7 Dec):** เป้า 650 เครื่อง/วัน
- **Weekday (8–11 Dec):** เป้า 390 เครื่อง/วัน
- **เป้ารวม:** 3,510 เครื่อง
- **Incentive:** ยอดที่เกินเป้าของแต่ละวัน เครื่องละ 100 บาท (Voucher Lotus's)

## เปิดดู

เปิด `index.html` ผ่านเว็บเซิร์ฟเวอร์ เช่น GitHub Pages (Settings → Pages → Deploy from branch `main` / root)
ถ้าดับเบิลคลิกเปิดไฟล์ตรงๆ เบราว์เซอร์จะไม่ยอมโหลดไฟล์ CSV ใน `data/`

## ไฟล์

| ไฟล์ | เนื้อหา |
|---|---|
| `index.html` | หน้า Dashboard |
| `runtime.js` | โหลดไฟล์ข้อมูลใน `data/` แล้ววาดหน้า |
| `tk_calc.js` | สูตรคำนวณ: เป้า, %ACH, Rank, Incentive, Trend |
| `tk_draw.js` | การ์ด ตาราง กราฟ และปุ่ม Export / Capture |
| `data/area_model.csv` | ยอด iPhone รายวัน × Area × รุ่น |
| `data/hourly.csv` | ยอดรายชั่วโมง × Area |
| `data/shop_daily.csv` | ยอดรายวัน × ร้าน |
| `data/stock_area.csv` | Stock iPhone × Area × รุ่น |
| `data/area_target_day.csv` | เป้าต่อวัน × Area (`target_day` = Weekend, `target_wd` = Weekday) |
| `data/shop_list.csv` | รายชื่อ 239 สาขา + % Con |
| `data/meta.json` | เวลาที่ดึงข้อมูลล่าสุด |

## ที่มาของข้อมูล

- **ยอดขาย:** Daily Sale Report (inv.true.th) บริษัท ไวร์เออ แอนด์ ไวร์เลส จำกัด
  - นับเฉพาะ H/S,IPH และไม่นับ Credit Note
- **Stock:** Stock Balance Summary By Product Report For Retail
- **อัปเดตข้อมูล:** แทนไฟล์ใน `data/` ด้วยชุดใหม่แล้ว push
