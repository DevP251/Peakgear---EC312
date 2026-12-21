export interface SiteLegalConfig {
  vatRate: number
  freeShippingThreshold: number
  flatShippingFee: number
}

export const SITE_LEGAL: SiteLegalConfig = {
  vatRate: 0.08,
  freeShippingThreshold: 500000,
  flatShippingFee: 35000,
}

export const COURSE_INFO = {
  school: "Trường Đại học Công nghệ Thông tin - ĐHQG TPHCM",
  faculty: "Khoa Hệ thống Thông tin",
  course: "EC312 - Thiết kế hệ thống thương mại điện tử",
  className: "EC312.R12",
  groupName: "Peakgear",
  instructor: "ThS. Trình Trọng Tín",
  address: "Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân, Thành phố Hồ Chí Minh",
  logoSrc: "/images/uit-logo.png",
  members: [
    { name: "Nguyễn Tấn Phát", studentId: "24521307" },
    { name: "Nguyễn Đặng Phước", studentId: "24521407" },
    { name: "Ngô Thiên Minh", studentId: "24521062" },
    { name: "Xa Văn Lâm", studentId: "24520942" },
    { name: "Phạm Lê Công Thanh", studentId: "24521635" },
  ],
}

export interface PolicyDocument {
  slug: string
  title: string
  legalBasis: string
  lastUpdated: string
  summary: string
  sections: Array<{
    heading: string
    content: string[]
  }>
}

export const POLICIES: PolicyDocument[] = [
  {
    slug: "dieu-kien-giao-dich-chung",
    title: "Điều kiện giao dịch chung",
    legalBasis: "Nội dung đồ án môn học, mô tả luật đang chạy trên website PeakGear",
    lastUpdated: "2026-12-21",
    summary:
      "Website này là đồ án môn học. Điều kiện dưới đây mô tả cách đặt hàng, giá và thanh toán đang chạy trên hệ thống.",
    sections: [
      {
        heading: "1. Phạm vi áp dụng",
        content: [
          "PeakGear là website đồ án môn EC312, không phải cửa hàng thương mại và không nhận đơn bán hàng thật.",
          "Khi đặt hàng trên trang Thanh toán và tích chọn điều khoản, người dùng xác nhận đã đọc các trang chính sách của đồ án.",
        ],
      },
      {
        heading: "2. Giá và thuế trên giao diện",
        content: [
          "Giá niêm yết bằng đồng Việt Nam, số nguyên. Phí giao hiện tách khỏi tiền hàng trước khi xác nhận đặt hàng.",
          "Dòng VAT 8% trên giao diện chỉ giải thích phần thuế đã nằm trong giá hàng, không cộng thêm vào tổng.",
          "Đồ án không xuất hóa đơn VAT. Checkout không có form yêu cầu hóa đơn.",
        ],
      },
      {
        heading: "3. Đặt hàng và thanh toán",
        content: [
          "Đặt hàng bắt buộc đăng nhập. Hệ thống tạo đơn Medusa ngay khi hoàn tất giỏ.",
          "Có hai cách trả: thanh toán khi nhận hàng (COD) và chuyển khoản SePay/VietQR.",
          "COD không có mã QR. Chuyển khoản hiện QR, giữ đơn 10 phút. Chỉ webhook SePay mới ghi đã thanh toán. Hết 10 phút chưa trả thì đơn bị hủy và tồn được trả lại.",
        ],
      },
    ],
  },
  {
    slug: "van-chuyen-giao-nhan-kiem-hang",
    title: "Chính sách vận chuyển, giao nhận và kiểm hàng",
    legalBasis: "Nội dung đồ án môn học, mô tả luật giao hàng đang chạy",
    lastUpdated: "2026-12-21",
    summary: "Hệ thống tự chọn cách giao. Phí tiêu chuẩn 35.000 đ hoặc 0 từ 500.000 đ. Giao cồng kềnh luôn 55.000 đ.",
    sections: [
      {
        heading: "1. Cách giao",
        content: [
          "Khách không chọn cách giao. Giỏ có lều, gậy, hoặc combo có thành phần nhóm shelter thì gắn giao cồng kềnh.",
          "Giỏ còn lại gắn giao tiêu chuẩn.",
          "Đồ án không cam kết giao nhanh 2 giờ hay giao trong ngày.",
        ],
      },
      {
        heading: "2. Biểu phí",
        content: [
          "Giao tiêu chuẩn: 35.000 đ, hoặc 0 khi tổng hàng sau giảm finder từ 500.000 đ.",
          "Giao cồng kềnh luôn 55.000 đ, kể cả khi đơn từ 500.000 đ.",
        ],
      },
      {
        heading: "3. Theo dõi đơn",
        content: [
          "Admin tạo vận đơn trên Medusa Admin. Đơn chuyển khoản chỉ tạo vận đơn khi đã thanh toán.",
          "Sau khi ship, chi tiết đơn hiện mã vận đơn và link theo dõi nếu có.",
        ],
      },
    ],
  },
  {
    slug: "doi-tra-hoan-tien",
    title: "Chính sách trả hàng và hoàn tiền",
    legalBasis: "Nội dung đồ án môn học, mô tả luật trả hàng đang chạy",
    lastUpdated: "2026-12-21",
    summary: "Trả hàng trong 30 ngày sau khi giao, hàng còn tem và chưa dùng. Không đổi size. Chỉ hoàn tiền hàng.",
    sections: [
      {
        heading: "1. Điều kiện trả",
        content: [
          "Khách gửi yêu cầu trả khi đơn đã giao, trong 30 ngày từ ngày giao, hàng còn tem và chưa dùng.",
          "Combo trả cả dòng. Bộ Gear-Finder trả từng món.",
          "Đồ án không hỗ trợ đổi size hay đổi sang mẫu khác.",
        ],
      },
      {
        heading: "2. Hoàn tiền",
        content: [
          "Chỉ hoàn tiền hàng. Phí giao không hoàn.",
          "Form trả hàng bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản.",
          "Kho nhận hàng thì cộng tồn và chuyển đơn sang chờ hoàn tiền. Admin chuyển khoản tay rồi bấm đã hoàn tiền.",
        ],
      },
      {
        heading: "3. Hủy đơn trước khi giao",
        content: [
          "Khách hủy được khi đơn còn chờ xác nhận và chưa có vận đơn đang mở.",
          "Đơn chuyển khoản đã trả phải gửi thông tin nhận hoàn. Sau hủy, đơn sang chờ hoàn cả tổng đơn, gồm phí giao.",
        ],
      },
    ],
  },
  {
    slug: "bao-hanh",
    title: "Bảo hành",
    legalBasis: "Nội dung đồ án môn học",
    lastUpdated: "2026-12-21",
    summary: "Đồ án không bảo hành thương mại 12–24 tháng.",
    sections: [
      {
        heading: "1. Phạm vi",
        content: [
          "PeakGear là website đồ án môn học, không phải cửa hàng thương mại.",
          "Đồ án không áp dụng bảo hành chính hãng 12–24 tháng cho lều, balo, bếp hay đèn.",
        ],
      },
      {
        heading: "2. Việc hệ thống đang làm",
        content: [
          "Khách dùng luồng trả hàng 30 ngày nếu đơn đã giao, hàng còn tem và chưa dùng.",
          "Chi tiết trả hàng nằm ở trang Chính sách trả hàng và hoàn tiền.",
        ],
      },
    ],
  },
  {
    slug: "bao-ve-thong-tin-ca-nhan",
    title: "Chính sách bảo vệ thông tin cá nhân",
    legalBasis: "Nội dung đồ án môn học, mô tả dữ liệu hệ thống đang lưu",
    lastUpdated: "2026-12-21",
    summary: "Hệ thống lưu thông tin tài khoản, địa chỉ giao và đơn hàng để chạy đồ án.",
    sections: [
      {
        heading: "1. Dữ liệu thu thập",
        content: [
          "Hệ thống lưu họ tên, email, số điện thoại, địa chỉ giao, lịch sử đơn và thông tin nhận hoàn khi khách hủy đơn đã trả hoặc gửi trả hàng.",
          "Mật khẩu do Medusa Auth xử lý. Website không lưu số thẻ ngân hàng.",
        ],
      },
      {
        heading: "2. Mục đích dùng",
        content: [
          "Dữ liệu dùng để đăng nhập, đặt hàng, giao hàng giả lập trên admin, gửi mail đơn hàng và hoàn tiền trong phạm vi đồ án.",
          "Đồ án không bán dữ liệu cho bên thứ ba.",
        ],
      },
      {
        heading: "3. Phạm vi đồ án",
        content: [
          "Đây là website môn học. Không có hotline hay email hỗ trợ thương mại.",
          "Thông tin nhóm và giảng viên nằm ở chân trang và cuối mỗi trang chính sách.",
        ],
      },
    ],
  },
]
