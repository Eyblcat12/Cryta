# 15 use case của Crypta

| Mã | Vai trò | Chức năng | Kết quả quan sát |
| --- | --- | --- | --- |
| UC-01 | Cả bốn vai trò | Đăng nhập và quản lý phiên | Mỗi tài khoản vào đúng trang theo vai trò. Tài khoản có mật khẩu tạm phải đổi mật khẩu. |
| UC-02 | Requester | Yêu cầu cấp mới | Chọn policy và gửi yêu cầu cấp khóa hoặc chứng thư. |
| UC-03 | Requester | Gia hạn hoặc thu hồi | Gửi yêu cầu cho tài sản thuộc sở hữu của mình. Approver quyết định theo phạm vi. |
| UC-04 | Requester | Theo dõi và hủy đơn | Xem tiến độ, lý do từ chối hoặc hủy đơn của mình khi còn chờ duyệt. |
| UC-05 | Requester | Tra cứu tài sản cá nhân | Mở chi tiết tài sản và sao chép fingerprint công khai. |
| UC-06 | Approver | Xem hàng chờ phòng ban | Chỉ thấy đơn trong đơn vị phụ trách. |
| UC-07 | Approver | Duyệt hoặc từ chối | Kiểm tra trạng thái, phạm vi và người tạo đơn. Hệ thống chặn tự duyệt. |
| UC-08 | Approver | Tra cứu hoạt động phòng ban | Xem thống kê và lịch sử xử lý trong phạm vi được giao. |
| UC-09 | CISO | Quản trị chính sách mật mã | Ban hành policy, tạo phiên bản và tra lịch sử. |
| UC-10 | CISO | Thu hồi khẩn cấp | Ghi lý do, gửi lệnh trực tiếp cho worker và theo dõi kết quả thực thi. |
| UC-11 | CISO | Tra cứu Audit Log | Lọc theo sự kiện, người thực hiện hoặc mã truy vết. |
| UC-12 | CISO | Giám sát tài sản toàn công ty | Theo dõi danh mục, trạng thái và cảnh báo tài sản. |
| UC-13 | System Admin | Quản lý phòng ban | Tạo và quản lý danh mục đơn vị. |
| UC-14 | System Admin | Quản lý tài khoản | Cấp, khóa hoặc kích hoạt tài khoản và thu hồi phiên theo quy tắc. |
| UC-15 | System Admin | Gán vai trò và phạm vi | Gán quyền và đơn vị phụ trách. Hệ thống chặn kiêm nhiệm CISO với System Admin. |

```mermaid
flowchart LR
    ALL["Cả bốn vai trò"] --> LOGIN["UC-01 · Đăng nhập"]
    USER["Requester"] --> U["UC-02 đến UC-05 · Yêu cầu và tài sản cá nhân"]
    APPROVER["Approver"] --> A["UC-06 đến UC-08 · Duyệt theo phòng ban"]
    CISO["CISO"] --> S["UC-09 đến UC-12 · Policy, thu hồi khẩn, audit và tài sản"]
    ADMIN["System Admin"] --> M["UC-13 đến UC-15 · Phòng ban, tài khoản và RBAC"]
```

![Các vai trò và nhóm use case](images/use-cases.png)

[Kịch bản nghiệm thu](NGHIEM_THU_UAT.md) gồm 12 luồng demo qua nhiều use case, cùng các bước kiểm riêng cho CISO và System Admin.
