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

## Chuyển động theo khớp

Chép motion.js vào thư mục dự án và nạp bằng <script src="motion.js"></script> trước mã hoạt hình. Các điểm dùng pixel [x, y], trục y hướng xuống.

- Gọi removeGreenScreen(image) một lần sau khi ảnh đã giải mã. Dùng Canvas trả về làm nguồn vẽ.
- Khai báo mỗi sprite bằng {image, crop: [x, y, width, height], anchor: [x, y]}. Điểm neo tính trên ảnh nguồn đầy đủ. drawSprite(context, sprite, position, angle) xoay quanh điểm neo theo radian.
- Với chi hướng xuống trên ảnh nguồn, thêm length là khoảng cách hai khớp trên ảnh. Giữ target cố định trong pha chân trụ. solveLimb trả về vị trí khớp giữa và điểm cuối trong tầm với. Dùng bend bằng 1 hoặc -1 để chọn chiều gập.

    const {joint, end} = solveLimb(start, target, upperLength, lowerLength, bend)
    drawSegment(context, upperSprite, start, joint, widthScale)
    drawSegment(context, lowerSprite, joint, end, widthScale)

Dùng sampleArc(start, end, height, progress) cho vật chuyển động giữa hai mốc tiếp xúc. progress chạy từ 0 đến 1. height là độ nâng so với đường thẳng ở giữa quãng. Căn âm thanh theo cùng mốc tiếp xúc, kiểm tra các khung hình liền trước và sau.

## Nhân vật VRoid và Three.js

Cài Node.js, chạy npm ci rồi npm run build trong kho. Chép dist/avatar.js vào thư mục dự án bên cạnh index.html. Đặt tệp VRM đã xuất từ VRoid Studio vào cùng dự án. Trình tải giữ vật liệu MToon nếu mô hình có khai báo. Dùng máy chủ HTTP để xem trước mô-đun ES.

Trong script type="module", tạo scene và camera bằng THREE xuất từ avatar.js. Gắn WebGLRenderer vào canvas đầu tiên, bật preserveDrawingBuffer để xuất khung hình. Đoạn sau giả định scene, renderer, camera, avatarURL, fps và contactTime do dự án cung cấp.

    import { loadAvatar, getJointPosition, applyPose, getBalancePose,
             getKickPose, getGazePose } from './avatar.js'

    const avatar = await loadAvatar(scene, avatarURL)
    const pin = { name: 'leftFoot', position: getJointPosition(avatar, 'leftFoot') }
    window.draw = time => {
      const delta = time - contactTime
      const lift = Math.exp(-((delta / 0.22) ** 2))
      const joints = {
        ...getBalancePose(time, lift),
        ...getKickPose(delta, 'right'),
        ...getGazePose(0.1, 0)
      }
      applyPose(avatar, 1 / fps, { joints, pin })
      renderer.render(scene, camera)
    }
    window.ready = true

Dùng giây cho thời gian và radian cho ba góc xoay XYZ. Tham số thứ hai của applyPose là thời gian giữa hai khung hình. Mỗi lần gọi sẽ đặt lại tư thế và biểu cảm trước khi áp dụng các giá trị mới. Có thể truyền thêm expressions với trọng số 0–1. Bỏ pin khi cả hai chân rời đất. Kiểm tra vị trí tiếp xúc theo tỷ lệ từng nhân vật.
