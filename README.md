# Quy trình làm hoạt hình Canvas

Kho này chứa quy trình và công cụ xuất phim dùng chung. Đặt mỗi dự án trong thư mục riêng ngoài kho. Git chỉ theo dõi các tệp được cho phép trong .gitignore.

## Chuẩn bị từng dự án

1. Chia kịch bản thành cảnh, ghi thời điểm bắt đầu, hành động, góc máy, lời thoại và hiệu ứng. Thu riêng từng vai rồi chỉnh thời gian cảnh theo bản thu.
2. Tạo mẫu nhân vật và bối cảnh bằng ImageGen. Tách lớp nền, nhân vật và đạo cụ. Vẽ các tư thế chính, tư thế chuyển tiếp và kiểm tra điểm tiếp xúc. Dùng lại chu kỳ khi hành động lặp lại.
3. Dựng HTML Canvas trong index.html của dự án. Thử 6–8 hình/giây cho khẩu hình, 12 cho bước đi và 24 cho động tác nhanh. Điều chỉnh theo cảnh. Khóa chân theo mặt đất và kiểm tra chuyển động khi tắt tiếng.
4. Đặt phụ đề, mốc cảnh, cách cắt sprite và mọi xử lý riêng trong dự án. Chỉ dùng tài nguyên cục bộ. Canvas đầu tiên quyết định kích thước xuất, chiều rộng và cao phải chẵn.
5. Khi URL có #render, tắt vòng lặp phát tự động. Đặt window.ready = true sau khi tải xong tài nguyên. Cung cấp hàm toàn cục draw(seconds) vẽ trọn khung hình từ thời gian tuyệt đối. Hàm này có thể trả về Promise.

## Cấu hình

Đặt project.json cạnh index.html. Mẫu cấu trúc tối thiểu cho phim không tiếng:

    {"duration": 10, "fps": 60, "audio": []}

duration tính bằng giây. fps là số nguyên dương, mặc định 60. Mỗi phần tử audio mô tả một đoạn âm thanh:

- file là đường dẫn tương đối trong thư mục dự án.
- start là thời điểm phát trên phim, offset là điểm bắt đầu trong tệp nguồn, cùng tính bằng giây và mặc định bằng 0.
- duration là độ dài đoạn tính bằng giây, mặc định đến cuối phim.
- gain_db chỉnh âm lượng trước khi trộn, mặc định bằng 0.

Có thể dùng nhiều đoạn từ cùng một tệp. FFmpeg trộn các đoạn rồi chuẩn hóa âm lượng.

## Xuất phim

Cài Python 3.10+, Google Chrome và FFmpeg có libx264 trong PATH. Chạy từ thư mục kho:

    python -m pip install playwright
    python render.py PATH_TO_PROJECT PATH_TO_OUTPUT.mp4

Bản xuất thành công thay thế tệp đích. Kiểm tra thời lượng, âm thanh, nhịp chuyển cảnh và độ khớp lời trước khi phát hành.
