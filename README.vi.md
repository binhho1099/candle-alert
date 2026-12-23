<div align="center">

<img src="docs/images/icon.png" width="96" alt="Candle Alert icon" />

# Candle Alert

### Không còn lỡ lúc nến đóng.

Widget nhỏ nổi trên chart, đếm ngược tới lúc nến đóng và báo chuông đúng lúc.

[English](README.md) · **Tiếng Việt**

[![Tải về](https://img.shields.io/badge/Windows-Tải%20về-0078D6?style=for-the-badge)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Setup.exe)
&nbsp;
[![Tải về](https://img.shields.io/badge/Ubuntu-Tải%20về-E95420?style=for-the-badge&logo=ubuntu&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Ubuntu.deb)
&nbsp;
[![AppImage](https://img.shields.io/badge/Linux-AppImage-334155?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Linux.AppImage)

Miễn phí, mã nguồn mở. Không cần tài khoản, không đăng nhập sàn, chạy offline.

[![Latest Release](https://img.shields.io/github/v/release/binhho1099/candle-alert?color=0284c7&label=version)](https://github.com/binhho1099/candle-alert/releases/latest)
[![License](https://img.shields.io/badge/license-MIT-10b981)](LICENSE)

<img src="docs/images/demo.gif" width="300" alt="Candle Alert đếm ngược rồi báo khi nến M5, M15 và H1 đóng" />

</div>

---

![Giao diện tối, giao diện sáng và lúc báo đóng nến](docs/images/screenshots.png)

## App làm được gì

- **Báo đóng nến M1, M5, M15, H1, H4.** Nhiều nến đóng cùng lúc thì gộp thành một lần báo.
- **Báo trước khi nến đóng** từ 1 đến 300 giây, chỉnh riêng cho từng khung.
- **Giờ New York**, tự đổi theo giờ mùa đông và mùa hè (EST/EDT).
- **ICT Killzone và Macro:** hiện phiên đang chạy, đếm ngược phiên kế tiếp, tự sửa tên và giờ được.
- **Luôn nổi trên cửa sổ khác**, có giao diện sáng và tối, 4 kiểu chuông.
- **Vẫn báo khi thu nhỏ.** Bấm `✕` là thoát hẳn app.

> Giờ đóng nến H4 tính theo giờ máy tính (0h, 4h, 8h...), nên có thể khác chart của sàn bạn dùng.

## Tải và cài đặt

| Hệ điều hành | File tải | Cách cài |
| --- | --- | --- |
| **Windows 10 / 11** | [Bản cài đặt `.exe`](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Setup.exe) | Mở file và làm theo hướng dẫn. |
| **Windows (không cần cài)** | [Bản portable `.zip`](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Windows-Portable.zip) | Giải nén rồi chạy `candle-alert.exe`. |
| **Ubuntu / Debian** | [Gói `.deb`](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Ubuntu.deb) | `sudo apt install ./Candle-Alert-Ubuntu.deb` |
| **Linux khác** | [`.AppImage`](https://github.com/binhho1099/candle-alert/releases/latest/download/Candle-Alert-Linux.AppImage) | `chmod +x Candle-Alert-Linux.AppImage && ./Candle-Alert-Linux.AppImage` |

> [!NOTE]
> **Windows hiện cảnh báo khi cài?** File chưa có chữ ký số nên Windows có thể hiện *"Windows protected your PC"*. Chỉ tải từ trang này, rồi bấm **More info → Run anyway**. Bạn có thể đối chiếu file với `SHA256SUMS-windows.txt` ở [trang phát hành](https://github.com/binhho1099/candle-alert/releases/latest).

## Dùng nhanh

| Bạn muốn | Cách làm |
| --- | --- |
| Di chuyển widget | Kéo thanh tiêu đề. |
| Bật M1 hoặc H4 | **Settings → Candles & Pre-alert** |
| Sửa Killzone / Macro | **Settings → ICT Killzones (NY)** hoặc **Macro Windows (NY)** |
| Trade crypto cuối tuần | Tắt **Weekend Market Closed** trong **Settings → General & Appearance**. |
| Tạm dừng báo | Chuột phải icon ở khay hệ thống → **Pause Alerts**. |
| Tắt chuông đang kêu | Bấm vào khung báo trên widget. |

## Góp ý và báo lỗi

Tạo một [issue trên GitHub](https://github.com/binhho1099/candle-alert/issues), viết tiếng Việt được.

## Quyền riêng tư và giấy phép

App chạy hoàn toàn trên máy bạn, không thu thập hay gửi dữ liệu. Mã nguồn theo [giấy phép MIT](LICENSE).
