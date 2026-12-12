import type { ProjectTranslation } from '../types';

export const projectsVi: Record<string, ProjectTranslation> = {
    rankizz: {
        type: "Ứng dụng web, tiện ích Chrome và Safari",
        description: "SEO, tìm kiếm AI, khám phá trên mạng xã hội và phân tích với giá phải chăng, gói gọn trong một không gian làm việc",
        problem: [
            "Trong lúc xây Subclip, mình đã thử nhiều cách làm marketing và SEO nổi bật lên vì nó cho kết quả cộng dồn theo thời gian. Vấn đề là các công cụ SEO như Ahrefs và Semrush khá đắt với người mới, và khi ai đó chỉ vừa bắt đầu thì rất khó để biện minh cho khoản đầu tư đó.",
            "Tìm kiếm giờ cũng không chỉ còn là thứ hạng trên web. Mọi người cần hiểu các trích dẫn và mức độ hiển thị trên AI trong các bài listicle, Reddit, YouTube và LinkedIn, đồng thời vẫn phải xem Google Search Console, Bing Webmaster và Google Analytics. Những công cụ và nền tảng này thường nằm rải rác ở nhiều dashboard khác nhau.",
        ],
        motivation: [
            "Mình muốn lấp khoảng trống đó cho các indie hacker, founder làm một mình và người kinh doanh cá nhân, những người cần nghiên cứu hữu ích trước khi có đủ nguồn lực để mạo hiểm với một gói phần mềm đắt tiền. Rankizz gom dữ liệu từ nhiều nhà cung cấp AI và nền tảng tìm kiếm về một chỗ để người dùng hiểu họ đang hiển thị ở đâu và cần cải thiện ở đâu.",
            "Mình cũng muốn Rankizz hợp với cách mọi người xây sản phẩm ngày nay. Thay vì bắt ai cũng phải sống trong thêm một dashboard nữa, sản phẩm có REST API và MCP để người dùng tự xây quy trình riêng và nối dữ liệu SEO và tìm kiếm AI vào các agent của chính họ.",
        ],
        mistakes: [
            "Phạm vi của nó lớn hơn nhiều so với một công cụ nghiên cứu từ khóa truyền thống. Kết hợp tìm kiếm web, trích dẫn AI, khám phá trên mạng xã hội, phân tích, API, MCP và một tiện ích trình duyệt nghĩa là phần nào cũng cần ranh giới rõ ràng và một quy trình hữu ích, thay vì biến thành thêm một mớ báo cáo rời rạc.",
        ],
        learnings: [
            "Rankizz càng làm mình tin rằng mức độ hiển thị ngày nay bị phân tán. Lên top Google chỉ là một phần của việc được người khác tìm thấy; được các hệ thống AI nhắc tới và xuất hiện trên những nền tảng mà các hệ thống đó học từ đó cũng quan trọng không kém.",
            "Sản phẩm này cũng khiến mình nghĩ sâu hơn về khác biệt giữa thu thập dữ liệu và biến dữ liệu thành hành động. Một dashboard chung chỉ hữu ích khi nó giúp ai đó quyết định nên nghiên cứu, đăng bài, theo dõi hay tự động hóa gì tiếp theo.",
        ],
        achievements: [
            "Rankizz gom thứ hạng web, trích dẫn AI, nghiên cứu listicle, Reddit, YouTube, LinkedIn, Search Console, Bing Webmaster và Google Analytics vào một không gian làm việc chung cho những ai muốn một lựa chọn dễ tiếp cận hơn so với các công cụ SEO doanh nghiệp đắt tiền.",
            "Tiện ích Chrome miễn phí cho phép người dùng lưu các website của đối thủ và các trang lấy cảm hứng để nghiên cứu SEO sau. Tùy lựa chọn của từng người, những mục đã lưu có thể đồng bộ vào cơ sở dữ liệu của Rankizz hoặc chỉ nằm trên thiết bị.",
            "Rankizz có dạng ứng dụng web với REST API và MCP, nên người dùng có thể dùng cùng dữ liệu nghiên cứu đó trong các quy trình riêng và các luồng tự động hóa chạy bằng agent.",
        ],
        storyLinkLabels: ["Tiện ích Chrome"],
    },
    subclip: {
        type: "Ứng dụng web, macOS, iOS và Windows",
        description: "Trình biên tập video bằng AI cho phụ đề, lồng tiếng, chép lời và dịch",
        problem: [
            "Hồi đó mình quay một video mỗi ngày cho kênh YouTube, và biên tập trở thành phần mình vật lộn nhiều nhất. Thêm phụ đề tốn thời gian, mà mình lại không tìm được công cụ nào cho tạo phụ đề không giới hạn. Lúc đó mình đã biết làm app, nên thấy đây là vấn đề đáng để giải. Subclip.app bắt đầu là lần đầu tiên mình thật sự làm một ứng dụng desktop bằng Electron.",
        ],
        motivation: [
            "Mình muốn làm một sản phẩm desktop mà người ta mua một lần rồi dùng mãi. Một app chạy local cũng có nghĩa là nhà sáng tạo có thể giữ video và bản chỉnh sửa trên máy của chính họ, thay vì phải tải hết lên một dịch vụ khác.",
        ],
        mistakes: [
            "Subclip.app là dự án mình theo lâu nhất, nên danh sách sai lầm cũng dài. Mình kỳ vọng quá nhiều vào nó trước khi nghiên cứu thị trường đủ kỹ. Mình cũng bắt đầu mà không có chiến lược phân phối rõ ràng, nên tỷ lệ chuyển đổi rất thấp dù đã dồn rất nhiều công sức vào sản phẩm.",
            "Sai lầm lớn nhất là mong một dự án duy nhất sẽ mang lại số tiền đổi đời. Kỳ vọng đó khiến mỗi giai đoạn chững lại đều nặng nề hơn, và đẩy mình vào quá nhiều thử nghiệm trước khi hiểu phần nào của sản phẩm hay marketing thật sự cần được chú ý.",
        ],
        learnings: [
            "Dự án này dạy mình về phân phối nhiều hơn bất cứ thứ gì mình làm trước đó. Mình hiểu build in public với mình là như thế nào, cách đăng bài trên Reddit mà không biến mọi bài thành quảng cáo, và SEO cũng như SEO kỹ thuật vận hành ra sao trong thực tế.",
            "Mình liên tục pivot sản phẩm thay vì dừng ở phiên bản desktop đầu tiên. Mỗi lần pivot đều đi kèm bài học về kỹ thuật lẫn kinh doanh. Vẫn còn nhiều thứ mình muốn ghi lại, nhưng bài học chính là: xây sản phẩm và tìm ra cách bán nó lặp đi lặp lại được là hai việc khác nhau.",
        ],
        achievements: [
            "Subclip.app trở thành startup hoàn chỉnh đầu tiên của mình và là dự án mình gắn bó lâu nhất. Đến giờ nó đã mang về hơn $1,100 tổng doanh thu. Với mình đó là con số lớn, dù việc kinh doanh vẫn chưa có lãi vì mình đã chi khá nhiều cho thử nghiệm và học hỏi.",
            "Sản phẩm cũng đã tạo ra doanh thu định kỳ. Mục tiêu của mình bây giờ là để nó tự nuôi được bản thân và rồi có lãi. Mình không biết việc đó sẽ mất vài tháng hay thêm một năm nữa, nhưng đó là điều mình đang hướng tới.",
        ],
        storyLinkLabels: ["kênh YouTube"],
    },
    'vm-mcp-test-lab': {
        type: "Hướng dẫn và thiết lập",
        description: "Để một AI agent trên Mac điều khiển máy ảo Windows, Linux và macOS nhằm kiểm thử ứng dụng desktop",
        problem: [
            "Mình làm việc trên Mac, nhưng các app mình phát hành cũng phải chạy được trên Windows và Linux. Kiểm thử bằng tay nghĩa là khởi động một VM, nhấp lại đúng luồng đó thêm lần nữa và mong là mình nhớ hết các bước. Mình muốn một AI agent trên Mac làm thay việc nhấp chuột đó bên trong một máy ảo.",
        ],
        motivation: [
            "MCP server có thể cho agent một màn hình, một con chuột và một bàn phím. Nếu một server như vậy chạy trong máy ảo UTM và agent kết nối tới nó qua mạng, agent có thể mở app, làm theo kịch bản kiểm thử và báo lại những gì nó thấy. Mình bắt đầu với Windows vì đó là chỗ còn thiếu trong việc kiểm thử của mình, rồi tìm hiểu các cách tương đương cho Linux và macOS.",
            "Mình cũng đang ghi lại toàn bộ thành một loạt hướng dẫn, kèm đúng các lệnh và những lỗi mình gặp, vì phần lớn thông tin mình tìm được nằm rải rác trong các thread issue. Hướng dẫn Windows MCP server là điểm khởi đầu, và mỗi hướng dẫn đều có bản Markdown để các agent khác đọc được.",
        ],
        mistakes: [
            "Mình cứ tưởng cài đặt chỉ cần một lệnh. Phiên bản Python mặc định cố build các package từ source trên Windows ARM và thất bại, rồi một package thứ hai lỗi vì thiếu trình liên kết C++. Ghim Python 3.12 và bỏ qua bước build từ source của một dependency đã giải quyết được, nhưng mình mất khoảng một tiếng build lỗi mới tìm ra.",
            "Mình cũng thử SSH vào VM Windows và phát hiện tính năng OpenSSH Server chưa được cài, còn bản tải về thì đứng ở thanh tiến trình rất lâu. Lẽ ra mình nên kiểm tra xem Windows có kết nối được tới Windows Update không trước khi đổ lỗi cho câu lệnh.",
        ],
        learnings: [
            "Chạy MCP server dưới dạng scheduled task khởi động khi đăng nhập là thứ biến bản demo thành thứ mình có thể tin dùng. Trước đó, cả hệ thống phụ thuộc vào việc một cửa sổ PowerShell phải luôn mở.",
            "Một agent điều khiển được desktop thì mạnh đúng như tên gọi. Server mình chạy không có xác thực, nên mạng là lớp bảo vệ duy nhất. Các hướng dẫn khuyên người đọc giữ VM trong mạng shared của UTM, chụp snapshot trước mỗi lần chạy kiểm thử, dùng một tài khoản dùng xong bỏ và không bao giờ forward cổng.",
        ],
        achievements: [
            "Bản thiết lập Windows chạy trọn vẹn từ đầu đến cuối: một VM Windows 11 trên Mac của mình chạy Windows MCP server khi đăng nhập, và Mac có thể truy cập endpoint MCP của nó qua mạng nội bộ.",
            "Hướng dẫn cho Linux và macOS được mình tổng hợp từ tài liệu gốc và mình ghi rõ điều đó trong từng bài; mình chưa tự chạy các bản thiết lập đó. Loạt hướng dẫn gồm Windows MCP server, Linux MCP server, macOS MCP server, UTM và tự động hóa kiểm thử trên máy ảo, SSH, RDP, và VNC so với RDP.",
        ],
        storyLinkLabels: ["Hướng dẫn Windows MCP server", "Linux MCP server", "macOS MCP server"],
    },
    'track-bad-habits': {
        type: "Ứng dụng iOS",
        description: "Ghi lại những lần lỡ tay, hiểu điều gì khiến bạn sa ngã và giữ trách nhiệm với chuỗi ngày và widget",
        problem: [
            "Consistent Tracker giúp mình thấy những việc mình làm đều đặn. Mình muốn một công cụ ngược lại cho những thói quen mình đang cố bỏ. Ý tưởng là ghi lại thói quen xấu một cách trung thực và dùng sự tự chịu trách nhiệm để những khuôn mẫu đó khó bị lờ đi hơn.",
        ],
        motivation: [
            "Mình đã có cách theo dõi sự đều đặn tích cực, nên làm Track Bad Habits giống như bước tiếp theo. Lần này mình không muốn thêm một web app nữa. Mình muốn làm một ứng dụng iOS native bằng Swift và dùng dự án này để học một app Apple đi từ phát triển đến phát hành như thế nào.",
        ],
        mistakes: [
            "FreeScreenshot là app macOS đầu tiên của mình, và mình không muốn lặp lại những sai lầm đó trên iOS. Mình dành thời gian học SwiftUI và hiểu cấu trúc của app trước khi nhờ AI giúp xây nó.",
            "Dù vậy mình vẫn làm backend phức tạp hơn mức cần thiết. Mình thêm paywall và dùng Supabase với PostgreSQL, trong khi một thiết lập local-first đơn giản hơn có lẽ đã đủ cho phiên bản đầu.",
        ],
        learnings: [
            "Bài học lớn nhất là quy trình phát hành. Mình học được App Store Connect hoạt động thế nào, cách chuẩn bị một bản build để gửi duyệt và cần những gì để một app iOS được chấp thuận. Quy trình có rất nhiều bước, nhưng mình đã đi qua được hết.",
        ],
        achievements: [
            "Track Bad Habits là app đầu tiên, thuộc bất kỳ loại nào, mà mình chính thức ra mắt trên một kho ứng dụng. Mình từng làm app Android trước đó nhưng chưa bao giờ đăng lên Play Store. Thấy một app từ chính điện thoại của mình trở nên có sẵn cho người khác qua App Store là một thành quả thật sự.",
        ],
    },
    mapyourideas: {
        type: "Ứng dụng web",
        description: "Ứng dụng brainstorm và vẽ sơ đồ tư duy chạy bằng AI",
        problem: [
            "Sau khi làm vài công cụ liên quan đến nhau, mình muốn có một chỗ để vẽ ra những gì mình muốn làm, những gì không muốn làm và các ý tưởng liên quan với nhau ra sao. Mình không tìm được quy trình nào khớp với cách đầu óc mình nhảy giữa các ý tưởng.",
        ],
        motivation: [
            "Mình muốn làm một thứ giống Miro, nhưng để AI làm nhiều việc hơn. AI sẽ giúp tạo đồ thị, định hình luồng và biến một suy nghĩ còn thô thành thứ có cấu trúc. mapyourideas.com là sản phẩm đầu tiên của mình có AI nằm ngay trong trải nghiệm cốt lõi.",
        ],
        mistakes: [
            "Vì đây là sản phẩm AI đầu tiên, mình mắc vài lỗi kiểu người mới. Mình xây quanh WebSockets dù không cần, rồi phát hiện cách đó không hợp với triển khai serverless trên Vercel. Mình cũng không biết các nhà cung cấp AI đã hỗ trợ streaming sẵn, nên tự làm luồng phản hồi khó hơn nhiều so với cần thiết.",
            "Mình đã tự làm một thứ gần giống AI SDK riêng trước khi hiểu các lựa chọn có sẵn. Mình cũng mới dùng React Flow, nên có vài cách xử lý chắp vá. Khi rao bán sản phẩm, mình vừa làm vừa học quy trình thanh toán và đăng bán, kể cả cách dùng Creem làm nhà cung cấp thanh toán.",
        ],
        learnings: [
            "Phần kỹ thuật khá khó, nhưng bài học quan trọng hơn lại đến từ phân phối. Lần ra mắt này mình can đảm hơn. Mình đăng về nó trên Threads, nơi mình chưa bao giờ coi là kênh bán hàng, và bài đăng đó mang về cho mình một khách hàng.",
            "Cách định vị làm được nhiều việc hơn một lời giới thiệu sơ đồ tư duy chung chung. Thay vì nói mình vừa làm thêm một công cụ vẽ flowchart, mình mô tả nó là sự kết hợp của Google Docs, ChatGPT và Miro. Một sơ đồ có thể thành tài liệu, và AI giúp định hình cả hai. Cách giải thích đó chạm được ít nhất một người, và mình tin nó đã có thể thành một doanh nghiệp thật nếu mình làm tiếp.",
        ],
        achievements: [
            "mapyourideas.com mang lại lần bán phần mềm đầu tiên của mình. Khách hàng đó ở lại bốn tháng. Tổng cộng mình kiếm được khoảng $36 và nhận về khoảng $28 sau phí. Một người dùng trả tiền chưa làm nó thành doanh nghiệp có lãi, nhưng nó chứng minh có người sẵn sàng trả tiền cho một ý tưởng mình đã xây.",
            "Ngay cả sau khi mình tắt backend và frontend, vẫn có người ghé website và email cho mình. Lúc đó mình chưa hiểu tiềm năng của SEO nên chưa bao giờ dồn sức vào nó. Nhìn lại, cách định vị và sự quan tâm kéo dài cho thấy ý tưởng này có tiềm năng hơn mình từng nghĩ.",
        ],
    },
    freescreenshot: {
        type: "Ứng dụng macOS",
        description: "Thêm nền nhiều màu đẹp mắt cho ảnh chụp màn hình trên Mac",
        problem: [
            "Trong lúc làm Consistent Tracker, mình muốn chia sẻ ảnh chụp màn hình của sản phẩm. Mình để ý thấy nhiều người dùng công cụ riêng để thêm nền nhiều màu cho ảnh chụp màn hình dễ chia sẻ hơn. Mình quyết định tự làm công cụ đó thay vì thêm một dịch vụ nữa vào quy trình làm việc.",
        ],
        motivation: [
            "FreeScreenshot chủ yếu là một dự án để học. Mình muốn biết liệu mình có thể làm một ứng dụng macOS với sự trợ giúp của AI hay không. Đó là app macOS đầu tiên của mình, và mình đã thất bại theo đủ kiểu trong lúc mò mẫm.",
        ],
        mistakes: [
            "Mình có kinh nghiệm với Android và web, nhưng gần như chưa làm gì với phát triển macOS native. Mình lao vào dự án mà không hiểu Swift, ký ứng dụng, đóng gói, hay một app Mac nên được tổ chức thế nào. Điều đó khiến cả những quyết định nhỏ cũng khó hơn mức cần thiết.",
        ],
        learnings: [
            "Bản thân sản phẩm khá đơn giản, nên mình dành nhiều thời gian hơn để học phân phối. Mình đăng nó lên Reddit với một tiêu đề thẳng thắn, định vị nó là lựa chọn thay thế cho một công cụ chụp màn hình đã có. Mọi người vốn đã hiểu sản phẩm cũ, nên họ hiểu ngay sản phẩm của mình làm gì và muốn thử bản thay thế mã nguồn mở.",
            "Lần ra mắt đó dạy mình rằng phân phối có thể quan trọng hơn độ phức tạp kỹ thuật. Một MVP nhỏ xíu vẫn có thể thu hút sự chú ý nếu mọi người hiểu nhanh vấn đề và cách định vị.",
        ],
        achievements: [
            "Mình đã làm được một ứng dụng macOS chạy được và học về notarization, ký code, cũng như khác biệt giữa bản build cho Mac chip Intel và Apple Silicon.",
            "Bài đăng trên Reddit có hơn 20,000 lượt truy cập, còn video YouTube có khoảng 200 đến 300 lượt xem. Mình cũng thấy có chuyển đổi. Nếu mình bán app có phí, có lẽ đã có người mua, nhưng mục tiêu lúc đó là tung ý tưởng ra, thử phản ứng và học. Phần đó hiệu quả hơn mình mong đợi.",
        ],
        storyLinkLabels: ["đăng nó lên Reddit"],
    },
    githubme: {
        type: "Ứng dụng web",
        description: "Biến bất kỳ README nào trên GitHub thành một bài viết dễ đọc",
        problem: [
            "Mình gần làm xong prosamik.com thì vướng câu hỏi sẽ đăng blog bằng cách nào. Mình từng làm ở một công ty WordPress nên hiểu CMS làm gì, nhưng không biết các công cụ như Payload CMS đã chạy tốt với Next.js. Lúc đó, tự làm CMS riêng có vẻ là giải pháp hiển nhiên.",
            "Mình không muốn xây và duy trì cả một backend chỉ để lưu bài viết. Mình cũng muốn có quản lý phiên bản cho từng bài. GitHub đã lo phần lưu trữ và lịch sử phiên bản qua các file README và Markdown, nên mình dùng GitHub làm CMS và hiển thị các file đó trong giao diện của prosamik.com.",
        ],
        motivation: [
            "Khi ý tưởng chạy được cho portfolio của mình, mình muốn nó hữu ích cho bất kỳ ai có README công khai trên GitHub nhưng chưa có website cá nhân. Quy tắc rất đơn giản: thay github.com bằng githubme.com trong URL của repository hoặc file Markdown, và cùng nội dung đó sẽ mở ra dưới dạng một trang đọc gọn gàng hơn.",
        ],
        mistakes: [
            "Sai lầm đầu tiên là mình không tìm hiểu các lựa chọn CMS đã có cho Next.js. Payload CMS và các công cụ được duy trì khác đã giải quyết bài toán xuất bản. Mình lao thẳng vào xây vì ý tưởng nghe quá hấp dẫn.",
            "Mình cũng mặc định nhiều người muốn làm đẹp trang README mà không kiểm chứng nhu cầu đó. Đó là một quyết định sản phẩm bốc đồng, và mình đã xây giải pháp trước khi kiểm tra xem có đủ người quan tâm đến vấn đề hay không.",
        ],
        learnings: [
            "githubme.com dạy mình cách làm một landing page đẹp hơn nhiều so với những gì mình làm trước đó. Về kỹ thuật, mình học được nội dung và API của GitHub hoạt động ra sao, cách nối trực tiếp frontend với backend, và cách proxy request khi trình duyệt không gọi được nguồn như mong đợi.",
            "Đằng sau mẹo đổi URL đơn giản đó là nhiều logic phân tích và hiển thị hơn người ta tưởng. Mình xây tốt hơn, nhưng vẫn tập trung vào phần làm hơn là phân phối hay hiểu người dùng muốn gì.",
        ],
        achievements: [
            "Sản phẩm cuối cùng có thể hiển thị một README qua tên miền của chính mình bằng cách xác định repository và file Markdown từ URL. Nó cũng hỗ trợ nhúng video YouTube, thứ mà trang README trên GitHub không hiển thị trực tiếp.",
            "Một developer có thể dùng githubme.com làm landing page công khai cho dự án mà không cần làm một website riêng. Đó là phần hữu ích nhất của thử nghiệm, dù mình không biến nó thành một doanh nghiệp lớn hơn.",
        ],
    },
    'consistency-tracker': {
        type: "Ứng dụng web",
        description: "Theo dõi sự đều đặn của bạn trên GitHub, Twitter, Instagram và YouTube",
        problem: [
            "Khi mình làm việc đều đặn mà chưa thấy kết quả ngay, rất dễ cảm thấy công sức chẳng đi đến đâu. GitHub đã có biểu đồ đóng góp cho việc code, nhưng mình không có gì tương tự cho việc đăng video YouTube hay giữ đều đặn trên Twitter và các nền tảng khác.",
            "Mình muốn có một cái nhìn công khai về nỗ lực đó. Nếu thấy được những ngày cộng dồn lại, mình nghĩ sẽ dễ giữ động lực hơn ngay cả trước khi có kết quả.",
        ],
        motivation: [
            "Mình không tìm được đúng công cụ theo dõi mình muốn, nên đã làm Consistent Tracker. Mình tin ý tưởng này cũng có thể giúp các indie hacker và nhà sáng tạo video muốn có một bản ghi nhìn thấy được về công việc họ làm mỗi ngày.",
        ],
        mistakes: [
            "Mình làm công cụ chủ yếu cho bản thân và dừng lại trước khi nó sẵn sàng cho người dùng khác. Mình đăng một landing page, Google bắt đầu xếp hạng nó cho các tìm kiếm như consistency tracker, nhưng đằng sau nhu cầu đó lại không có sản phẩm hoàn chỉnh.",
            "Vì chưa bao giờ hoàn thiện trải nghiệm production, mình không thể biết lượng truy cập từ tìm kiếm có thành người dùng hay doanh thu hay không.",
        ],
        learnings: [
            "Theo dõi hoạt động công khai trên nhiều nền tảng khó hơn mình nghĩ. Một số nền tảng không cung cấp đủ dữ liệu nếu không xác thực tài khoản. Lúc đó mình chưa hiểu các công cụ scraping có thể dùng cho tài khoản công khai, còn dữ liệu tài khoản riêng tư thì cần kết nối đàng hoàng và một dashboard cho người dùng.",
            "YouTube dạy mình một bài học đặc biệt hữu ích về ngày và múi giờ. Mình sống theo giờ IST, server chạy ở Mỹ, và một số phần của công cụ tính hoạt động theo UTC. Một bài đăng gần nửa đêm có thể bị tính sang nhầm ngày, trừ khi mình lưu và hiển thị ngày theo giờ địa phương của người dùng.",
        ],
        achievements: [
            "Mình đã dùng Consistent Tracker để ghi lại 180 ngày đăng video YouTube. Một số nền tảng đã có sẵn kiểu hiển thị đóng góp riêng, nhưng phần theo dõi YouTube thì mình tự làm, kiểm tra mỗi ngày và giữ được chuỗi.",
            "Nhìn bản ghi cuối cùng khiến nỗ lực trở nên thật. Dự án đã làm được đúng điều mình cần ban đầu, dù mình chưa hoàn thiện nó thành sản phẩm cho mọi người.",
        ],
    },
    'tweet-copier': {
        type: "Tiện ích Chrome",
        description: "Lưu tweet và thread chỉ với một cú nhấp dưới dạng văn bản để phân tích và lấy cảm hứng",
        problem: [
            "Mình hay lưu những thứ truyền cảm hứng trên Twitter, nhưng bôi đen và sao chép cả một tweet bằng chuột rất phiền. Hồi đó thread đang thịnh, và sao chép nguyên một thread còn mệt hơn nữa.",
        ],
        motivation: [
            "Mình chưa từng làm tiện ích Chrome. Các công cụ AI đã đủ tốt để hỗ trợ, và mình đang dùng Cursor, nên quyết định làm một tiện ích nhỏ thêm nút sao chép ngay trên Twitter. Nó sẽ sao chép một tweet hoặc gom cả một thread thành dạng văn bản dùng lại được.",
        ],
        mistakes: [
            "Mình làm tiện ích bằng HTML, CSS và JavaScript thuần. Cách đó chạy được, nhưng giá mà mình dùng một framework như Plasmo. Dự án đã có thể dạy mình một quy trình làm tiện ích dễ bảo trì hơn, thay vì chỉ những mảnh ở tầng thấp nhất.",
        ],
        learnings: [
            "Mình học được cấu trúc của một tiện ích Chrome, cách nó tương tác với một website có sẵn và cách debug code chạy bên trong giao diện của một sản phẩm khác. Đến cuối, mình biết mình có thể làm một tiện ích trình duyệt hữu ích với sự trợ giúp của AI.",
        ],
        achievements: [
            "Mình đã hoàn thành và phát hành code qua GitHub. Mình không đăng Tweet Copier lên Chrome Web Store vì phải trả phí developer. Nhìn lại, trả khoản phí đó có lẽ cũng đáng, nhất là khi mình định làm thêm nhiều tiện ích nữa.",
            "Dự án cũng cho mình thêm một repository để duy trì đàng hoàng và một nền tảng chạy được để dùng lại cho các ý tưởng tiện ích trình duyệt sau này.",
        ],
    },
    onlinedb: {
        type: "Ứng dụng web",
        description: "Kết nối cơ sở dữ liệu localhost hoặc serverless để xem và sửa dữ liệu dễ dàng",
        problem: [
            "Trong lúc làm githubme.com, mình chật vật khi xem các bản ghi trong cơ sở dữ liệu PostgreSQL local. Mình muốn dán URL của database vào một giao diện công khai và xem các bảng, dù database đó chạy local hay được host qua nhà cung cấp như Supabase hoặc Neon.",
        ],
        motivation: [
            "Nói thật thì động lực là mình muốn kiếm tiền từ dự án này. Mình cũng muốn có cách dễ hơn để xem dữ liệu PostgreSQL local mà không phải viết query riêng mỗi lần. Lúc đó mình chưa biết Drizzle Studio, nên một trình xem database trên trình duyệt có vẻ là sản phẩm hữu ích.",
            "Mình cũng chẳng biết gì về thanh toán hay phần lớn mảng kinh doanh. Mình quyết định cứ làm công cụ trước rồi xem có ai chịu trả tiền không.",
        ],
        mistakes: [
            "Sai lầm đầu tiên quen thuộc: mình không tìm hiểu kỹ các lựa chọn có sẵn. Drizzle Studio đã giúp xem database local rất dễ.",
            "Mình cũng hiểu sai việc một web app đã triển khai có thể kết nối tới đâu. Một server chạy trên Vercel hay nơi khác không thể kết nối trực tiếp tới database trên localhost của người dùng. Muốn lộ nó ra ngoài phải dùng tunnel như ngrok, mà tunnel HTTPS thì không đủ cho PostgreSQL. Mình cần TCP forwarding, thứ bị giới hạn ở gói ngrok miễn phí. Bắt ai đó trả tiền cho ngrok rồi trả tiền cho mình chỉ để xem một database local thì rất khó thuyết phục.",
        ],
        learnings: [
            "Thất bại đó dạy mình khác biệt giữa kết nối HTTP, HTTPS và TCP, và việc mở một cổng local ra web nghĩa là gì. Mình cũng học được cùng vấn đề đó thay đổi ra sao khi database nằm trên VPS thay vì máy local.",
            "Mình học thêm về database, cách làm một giao diện bảng dễ dùng và cách các lệnh có thể chạy phía sau UI. Đây cũng là dự án giúp mình biết đến Drizzle.",
        ],
        achievements: [
            "Mình đã hoàn thành một dự án phức tạp về kỹ thuật từ đầu đến cuối. Mình mở được database local qua kết nối TCP và xem nó từ một giao diện web.",
            "Nó không trở thành một doanh nghiệp khả thi, nhưng làm cho kết nối đó chạy được vẫn là một thành quả. Thử nghiệm hoàn chỉnh này dạy mình nhiều hơn hẳn so với ý tưởng ban đầu.",
        ],
    },
    prosamik: {
        type: "Ứng dụng web",
        description: "Website cá nhân và portfolio sản phẩm",
        problem: [
            "Mình đi lên từ phát triển Android và có nền tảng code khá vững, nhưng chưa biết làm web. Next.js đang phổ biến, nên học nó có vẻ là cách thực tế để hiểu các ứng dụng web hiện đại hoạt động thế nào.",
            "Vấn đề muôn thuở của người mới là không biết nên làm gì. Mình không muốn làm theo tutorial rồi chép dự án của người khác, nên chọn thứ mình thật sự cần: chính website portfolio này.",
        ],
        motivation: [
            "Developer nào cũng cần một portfolio. Khi bắt đầu hành trình indie hacking, mình cũng muốn có một bản ghi về công việc đằng sau nó. Nếu hành trình không thành công về mặt kinh doanh, mình vẫn có một nơi cho thấy mình đã xây gì và đã cố gắng thế nào.",
            "Mình muốn một nhà tuyển dụng, cộng sự hay khách hàng trong tương lai nhìn vào prosamik.com và hiểu rằng mình làm được những gì mình nói. Ở thời điểm đó, làm portfolio dưới dạng ứng dụng Next.js có vẻ là bước đầu đúng đắn.",
        ],
        mistakes: [
            "Sai lầm đầu tiên là chọn sự phức tạp vì muốn dự án có cảm giác thử thách về kỹ thuật. Mình nghe nhiều về concurrency trong Go, nên quyết định làm kiến trúc microservices với frontend Next.js và backend Go. Một portfolio không cần kiến trúc đó.",
            "Mình chưa biết cách nối frontend và backend cho đúng. Mình học bằng cách hỏi ChatGPT, đưa câu trả lời vào code, đọc lỗi rồi thử lại. Hồi đó mình chưa dùng Codex hay Claude. ChatGPT kém hơn các công cụ bây giờ, nhưng quá trình chậm đó buộc mình phải thấy nhiều bug và quyết định mà một developer thường xử lý.",
        ],
        learnings: [
            "Làm prosamik.com dạy mình frontend và backend giao tiếp với nhau thế nào. Mình học cách triển khai frontend lên Vercel và backend lên Railway, kể cả cách Docker hóa backend và hiểu container đang làm gì.",
            "Mình cũng lần đầu làm OAuth và gửi email qua SMTP. Từng phần đó không có gì đặc biệt, nhưng tự làm từ đầu qua các cuộc trò chuyện với ChatGPT cho mình một bức tranh thực tế về cách một ứng dụng web hoàn chỉnh ghép lại với nhau.",
        ],
        achievements: [
            "Thành quả chính là học được cách code cùng AI mà không bỏ đi tư duy kỹ thuật. Kinh nghiệm code trước đó giúp mình hiểu chuyện gì đang diễn ra đằng sau đoạn code được sinh ra, nhờ vậy prompt của mình chính xác hơn.",
            "Càng xây nhiều phần của ứng dụng, kiến thức của mình càng tốt lên và câu hỏi mình đặt ra cũng vậy. prosamik.com vừa là portfolio vừa là dự án dạy mình rằng phát triển có AI hỗ trợ hiệu quả hơn nhiều khi người viết prompt vẫn hiểu hệ thống.",
        ],
    },
    "mirror-howl": {
        type: "Ứng dụng Mac, iPhone, iPad và Android",
        description: "Chia sẻ và điều khiển màn hình iPhone, iPad hoặc Android từ Mac, bằng tay hoặc qua AI agent (MCP), giống iPhone Mirroring của Apple nhưng camera vẫn hoạt động",
        problem: [
            "Phần lớn công cụ phản chiếu màn hình gửi mọi khung hình qua router Wi-Fi, nên mỗi khung hình phải đi qua không khí hai lần và chờ trong hàng đợi của router sau các lưu lượng khác. Khi mình đo đường đi đó trên chính các thiết bị của mình, độ trễ thông thường cao hơn khoảng 1,5 lần so với kết nối trực tiếp, còn 5% khung hình tệ nhất đến muộn hơn khoảng 4 lần. Khi cuộn, điều đó hiện ra thành hiện tượng giật.",
            "Nhìn thấy màn hình mới chỉ là một nửa. Mình còn muốn nhấp chuột để chạm, kéo để vuốt và gõ bằng bàn phím Mac, và trên iPhone, iPad thì việc đó nghĩa là phải đi qua các dịch vụ dành cho nhà phát triển riêng tư, không có tài liệu của iOS 27, thứ mà Apple có thể thay đổi bất cứ lúc nào.",
        ],
        motivation: [
            "Mình muốn một app Mac duy nhất cho cả iPhone, iPad và Android: mỗi thiết bị một cửa sổ, có hình dáng giống thiết bị, để mình nhấp và gõ vào, cùng một MCP server tích hợp ngay trong app đó để AI agent có thể chụp màn hình, đọc chữ trên màn hình, chạm, vuốt, gõ và mở app trên một thiết bị thật. VM MCP Test Lab cho agent một màn hình, một con chuột và một bàn phím bên trong máy ảo; Mirror Howl cho nó điện thoại và máy tính bảng thật.",
            "Mình cũng muốn nó giữ được tính cục bộ và mở. Không có dịch vụ đám mây, không có tài khoản, không có analytics, và MCP server chỉ lắng nghe trên chính chiếc Mac. Mã nguồn mở theo giấy phép AGPL-3.0 trong repo GitHub, bản phát hành mới nhất luôn có sẵn các tệp dùng ngay, và app cho iPhone và iPad đang beta công khai trên TestFlight.",
        ],
        mistakes: [
            "Mirror Howl từng bảo mọi người bật Mạng cục bộ trong khi thật ra app trên Mac chỉ đang đóng. Việc đó đưa họ tới sai chỗ cài đặt. Giờ nó chỉ đổ lỗi cho Mạng cục bộ khi hệ thống báo đúng lỗi chính sách; còn lại thì nó báo không tìm thấy Mac và gợi ý mở Mirror Howl trên Mac, đánh thức máy hoặc vào cùng mạng Wi-Fi.",
            "Ở phiên bản 0.4.0, mình phải chuyển mọi app sang bundle ID com.prosamik mới, và một ID mới sẽ được cài như một app mới. Giờ app Mac sao chép các thiết bị đã ghép đôi, MCP token và cài đặt của app cũ trong lần mở đầu tiên. Các công cụ sideload ký lại app iPhone và iPad với một App Group khác, nên giờ app tự tìm App Group của nó khi chạy và tính năng chia sẻ màn hình vẫn hoạt động trong các bản sideload.",
            "Trên Android, cài đặt bị hạn chế dành cho app sideload âm thầm chặn dịch vụ hỗ trợ tiếp cận của một APK cài ngoài Play Store, mà dịch vụ hỗ trợ tiếp cận chính là cách Mac điều khiển điện thoại. Không có gì báo lỗi rõ ràng; chỉ là điều khiển không hoạt động. Giờ thông báo về điều khiển Android trong app Mac đã bao gồm trường hợp đó.",
            "Chạm nhanh dùng các giao diện riêng tư của Apple, và một app Mac dùng chúng thì không thể lên Mac App Store, thậm chí cả TestFlight cho Mac. Vì vậy app Mac được phát hành dưới dạng DMG ký bằng Developer ID và được Apple notarize, còn app iPhone và iPad đi qua TestFlight.",
            "macOS 14 trở lên có thể bỏ qua NSApp.activate, nên khi một thiết bị đang chờ Cho phép, cửa sổ ghép đôi có thể bị che sau các app khác. Giờ cửa sổ ghép đôi nổi lên trên các cửa sổ khác trong lúc thiết bị chờ.",
        ],
        learnings: [
            "Đo đạc tốt hơn đoán mò. Các con số glass-to-glass cho thấy kết nối Wi-Fi trực tiếp ngang hàng (AWDL, kết nối mà AirDrop dùng) đáng để bỏ thêm công sức, và cho thấy chính xác Android, vốn không có AWDL, phải trả giá bao nhiêu khi đi qua router.",
            "Một gợi ý sai trong thông báo lỗi khiến người dùng mất công hơn một thông báo đơn giản. Giờ mình chỉ hiện cách sửa cụ thể khi hệ thống đã báo cho app biết điều gì bị sai.",
            "Phát hành ngoài App Store có luật riêng: notarize cho Mac, duyệt beta cho TestFlight, các bản ký lại với ID khác khi sideload và các giới hạn của Android với app sideload. Mỗi thứ đều cần một thay đổi trong app, chứ không chỉ một dòng trong README.",
        ],
        achievements: [
            "iPhone và iPad stream qua kết nối trực tiếp với độ trễ glass-to-glass khoảng 18 ms thông thường và 24 ms cho 5% khung hình tệ nhất trên iPad Pro 11-inch (M4), và khoảng 21 ms và 29 ms trên iPhone 16, đo trong 40 giây vuốt liên tục. Qua router, cùng các thiết bị đó đo được 24 ms và 98 ms, và 34 ms và 110 ms.",
            "Android không có AWDL, nên điện thoại hoặc máy tính bảng Android luôn stream qua router Wi-Fi. Một chiếc realme narzo N53 chạy Android 15 đo được khoảng 16 ms thông thường và khoảng 60 ms cho 5% tệ nhất qua UDP (theo từng khoảng 5 giây: 11 đến 18 ms và 51 đến 98 ms).",
            "Với chạm nhanh, một cú chạm từ Mac đến iPhone hoặc iPad trong 30 đến 32 ms, và chạm nhanh sẵn sàng khoảng 1 giây sau khi app Mac khởi động. Trên Android, công cụ agent cho Home mất 56 ms và App Switcher mất 121 ms.",
            "Kết nối lại không cần ai giúp. Sau khi app Mac bị buộc thoát, iPhone hoặc iPad kết nối lại trong khoảng 9 đến 10 giây và việc phát màn hình vẫn tiếp tục; Android tiếp tục chia sẻ khoảng 5 giây sau khi app Mac khởi động lại.",
            "Dự án có 210 bài kiểm thử Swift. Trong bản phát hành mới nhất luôn có một DMG cho Mac đã được notarize, một Android APK và một app iPhone và iPad để sideload.",
        ],
        storyLinkLabels: [
            "repo GitHub",
            "TestFlight",
            "bản phát hành mới nhất",
        ],
        product: {
            tagline: "Chia sẻ và điều khiển màn hình điện thoại hoặc máy tính bảng từ Mac, bằng tay hoặc qua AI agent. Giống iPhone Mirroring của Apple, hỗ trợ cả iPad và Android, và camera vẫn hoạt động.",
            buttonLabels: [
                "Tải cho Mac",
                "TestFlight",
                "Android APK",
                "GitHub",
            ],
            iconAlt: "Biểu tượng app Mirror Howl: một con sói bạc đang tru trên nền tối",
            screenshots: [
                {
                    alt: "iPad được phản chiếu trên Mac với app Máy tính đang mở và thanh công cụ hiện ra: Home, App Switcher, Spotlight, Rotate, Screenshot, Screen hoặc Camera, và nhiều nút khác",
                    caption: "iPad được phản chiếu, hiện thanh công cụ",
                },
                {
                    alt: "iPhone được phản chiếu trên Mac trong một cửa sổ có hình dáng iPhone, với Dynamic Island và viền đen mỏng",
                    caption: "iPhone được phản chiếu",
                },
                {
                    alt: "Danh sách thiết bị trên Mac: một iPhone, một iPad và hai điện thoại Android đã ghép đôi cùng trạng thái của chúng, Webcam, Start hoặc Stop Sharing, và Open",
                    caption: "Mac: danh sách thiết bị",
                },
                {
                    alt: "Pair New Device trên Mac với dữ liệu demo: các bước, một mã QR và một mã 6 chữ số",
                    caption: "Mac: Pair New Device",
                },
                {
                    alt: "App Mirror Howl trên iPhone: Mac đã ghép đôi, Start Sharing, camera và tệp",
                    caption: "App iPhone",
                },
                {
                    alt: "App Android đã ghép đôi với một Mac: Start Sharing và các bước để bật điều khiển từ Mac",
                    caption: "App Android",
                },
            ],
            features: [
                {
                    title: "Phản chiếu trực tiếp",
                    text: "Mỗi thiết bị có cửa sổ riêng, có hình dáng giống thiết bị, ở kích thước thật. Cửa sổ xoay khi thiết bị xoay.",
                },
                {
                    title: "Điều khiển từ Mac",
                    text: "Nhấp để chạm, kéo để vuốt, giữ để nhấn lâu và gõ bằng bàn phím Mac. Với chạm nhanh, một cú chạm đến nơi trong khoảng 30 ms.",
                },
                {
                    title: "AI agent",
                    text: "MCP server tích hợp sẵn cho phép agent chụp màn hình, đọc chữ trên màn hình, chạm, vuốt, gõ, mở app và gửi tệp. Kết nối Claude Code, Codex, Claude Desktop, Cursor hoặc VS Code chỉ với một cú nhấp.",
                },
                {
                    title: "Camera và webcam",
                    text: "Khác với iPhone Mirroring, camera vẫn hoạt động khi đang phản chiếu và bạn điều khiển nó từ Mac. Camera trước, góc rộng, góc siêu rộng và tele với điều khiển thủ công. Chọn Mirror Howl Camera trong FaceTime, Zoom, OBS hoặc trình duyệt, ở 720p hoặc 1080p.",
                },
                {
                    title: "Tệp và clipboard",
                    text: "Thả tệp vào cửa sổ thiết bị để gửi, gửi tệp và ảnh ngược lại, và chia sẻ clipboard theo cả hai chiều. Ảnh chụp màn hình được lưu vào thư mục ảnh chụp màn hình trên Mac của bạn.",
                },
                {
                    title: "Ghép đôi dễ dàng",
                    text: "Quét mã QR mà Mac hiển thị, hoặc kiểm tra xem hai màn hình có hiện cùng một số không, giống Bluetooth. Mã 6 chữ số là phương án dự phòng.",
                },
                {
                    title: "Android",
                    text: "Android 10 trở lên: phản chiếu, điều khiển qua dịch vụ hỗ trợ tiếp cận của app, camera và tệp. Cùng app Mac, cùng giao thức. Không cần Chế độ nhà phát triển, gỡ lỗi USB hay adb.",
                },
                {
                    title: "Chỉ chạy cục bộ",
                    text: "Không có dịch vụ đám mây, không tài khoản và không analytics. Chỉ những thiết bị bạn đã ghép đôi mới được chấp nhận.",
                },
            ],
            diagram: {
                alt: "Sơ đồ kiến trúc. iPhone hoặc iPad chạy app Mirror Howl, một broadcast extension, một share extension và các dịch vụ CoreDevice của iOS 27. Điện thoại hoặc máy tính bảng Android chạy Mirror Howl cho Android cùng dịch vụ hỗ trợ tiếp cận của nó, qua router Wi-Fi. Mac chạy server kết nối, bộ nhận video UDP, giải mã bằng phần cứng, mỗi thiết bị một cửa sổ, bộ định tuyến đầu vào, chạm nhanh, đọc màn hình, MCP server và camera extension. FaceTime, Zoom, OBS và trình duyệt dùng camera; AI agent dùng MCP server.",
                caption: "Các thành phần trên iPhone hoặc iPad, trên Android, trên Mac và các app Mac khác dùng chúng.",
            },
            install: [
                "Mac: tải DMG, mở ra và kéo Mirror Howl vào Applications.",
                "iPhone hoặc iPad: cài TestFlight từ App Store, mở link TestFlight trên thiết bị, chạm Chấp nhận, rồi Cài đặt.",
                "Android: mở APK trên điện thoại và cho phép cài đặt, sau đó bật Mirror Howl trong Cài đặt, Hỗ trợ tiếp cận một lần để điều khiển máy từ Mac.",
                "Ghép đôi: quét mã QR mà Mac hiển thị, hoặc kiểm tra xem hai màn hình có hiện cùng một số không, rồi bắt đầu chia sẻ.",
            ],
            requirements: [
                "Một máy Mac chạy macOS 26 trở lên.",
                "iPhone hoặc iPad chạy iOS hoặc iPadOS 26 trở lên. Phản chiếu, camera, webcam và tệp hoạt động mà không cần Chế độ nhà phát triển; điều khiển từ Mac và các công cụ agent cần iOS hoặc iPadOS 27 với Chế độ nhà phát triển.",
                "Điện thoại và máy tính bảng chạy Android 10 trở lên.",
                "Bật Wi-Fi trên cả hai và dùng cùng một mạng.",
            ],
            guideLabels: [
                "Hướng dẫn cài đặt",
                "Tự chạy",
                "Thiết lập Android",
                "Công cụ MCP cho agent",
                "Website dự án",
            ],
        },
    },
    "panda-stream": {
        type: "Ứng dụng iPad và Mac",
        description: "Biến iPad Pro thành studio livestream trong khi Mac chỉ gửi màn hình",
        problem: [
            "OBS rất nặng trên MacBook Air. Khi các coding agent đang làm việc, render và build trên cùng một máy, với ít nhân CPU và RAM thấp thì chẳng còn bao nhiêu cho buổi stream, và stream bằng OBS bị crash hoặc giật lag.",
            "Các app stream trên desktop vừa ghi hình, ghép cảnh, mã hóa vừa tải lên trên cùng một chiếc Mac, nên buổi stream tranh tài nguyên với chính công việc mình đang muốn trình chiếu.",
        ],
        motivation: [
            "Panda Stream chuyển việc trộn và mã hóa sang iPad, nên Mac chỉ cần gửi màn hình. iPad trở thành trung tâm điều khiển: nó giải mã luồng từ Mac, thêm webcam và mic USB, dựng các cảnh trong một compositor Metal và lên sóng trên Twitch, YouTube hoặc bất kỳ server RTMPS nào.",
            "Mình cũng muốn Mac không dính tới các thông tin bí mật. Stream key nằm trong Chuỗi khóa của iPad, Mac không gửi gì cho tới khi một iPad được ghép đôi với cùng một mã 6 chữ số trên cả hai màn hình, và mọi thứ giữa hai máy được mã hóa đầu cuối với khóa mới cho mỗi phiên.",
        ],
        mistakes: [
            "Mình đã đổi bundle ID hơn một lần trước khi chốt com.prosamik.pandastream cho iPad và com.prosamik.pandastream.sender cho Mac ở bản 1.2.0. Mỗi lần đổi là cài như một app mới, nên ai nâng cấp cũng phải cho phép Ghi màn hình, ghép đôi và nhập stream key lại từ đầu.",
            "App gửi trên Mac bị crash khi camera là camera ảo của OBS, vì nó giới hạn tốc độ khung hình trên một định dạng không hỗ trợ điều đó. Giờ nó chỉ giới hạn tốc độ khung hình khi định dạng cho phép.",
            "Một lần iPad kết nối lại nhanh có thể làm mất màn hình Mac, vì việc bắt đầu và dừng ghi hình chạy chồng lên nhau. Giờ chúng chạy lần lượt từng cái một.",
            "Bản build iPad đầu tiên không phải app iPad native toàn màn hình, và các khung monitor bị nhấp nháy. Build nó thành app iPad native và render vào một drawable Metal mới ở mỗi khung hình đã sửa được cả hai.",
        ],
        learnings: [
            "Chia việc ra mới là cái lợi thật sự. App gửi trên Mac dùng 10 đến 28% của một nhân CPU và khoảng 157 MB khi stream. Mình ước tính nếu làm tất cả trên cùng chiếc M2 thì sẽ tốn khoảng 35 đến 60% của một nhân và khoảng 300 MB. Đó là ước tính, không phải số đo, nhưng nó giảm tải stream trên Mac đi khoảng một nửa.",
            "Các media engine của Apple làm thay đổi phép tính. Mã hóa và giải mã video chạy trên chúng ở cả hai thiết bị, nên gần như không hiện ra thành tải CPU, và cả hai app đều để trống hơn 95% CPU của thiết bị.",
            "Giữ giao thức truyền trong một Swift package dùng chung, StudioKit, nghĩa là app Mac và app iPad không thể lệch nhau. Bài kiểm thử loopback của nó chạy mã hóa phần cứng, UDP mã hóa và giải mã trong cùng một tiến trình và kiểm tra độ trễ trung vị luôn dưới 80 ms.",
        ],
        achievements: [
            "Mình đã chạy một buổi stream thử không công khai dài 4,5 phút trên YouTube với zoom khi nhấp, hiệu ứng nhịp khi nhấp, con trỏ vẽ lại, zoom bám theo, kính lúp và chuyển cảnh, và nó kết thúc với 0 khung hình bị rớt.",
            "Trong các buổi stream thử có đo đạc, Mac gửi màn hình ở 31 đến 50 fps, thời gian khứ hồi Mac tới iPad là 9 đến 33 ms, còn iPad ghép cảnh ở 30 fps và phát 5,5 đến 6,5 Mbps qua RTMPS.",
            "Toàn bộ compositor Metal chỉ là một shader 80 dòng. App iPad có 66 bài kiểm thử, và package StudioKit dùng chung có thêm 82 bài cho giao thức, mã hóa, truyền tải, codec và loopback.",
            "Cả hai app đều miễn phí và mã nguồn mở theo giấy phép AGPL-3.0 trong repo GitHub. Trong bản phát hành mới nhất luôn có một DMG cho Mac đã được notarize và một app iPad để sideload, và app iPad đang beta công khai trên TestFlight.",
        ],
        storyLinkLabels: [
            "repo GitHub",
            "TestFlight",
            "bản phát hành mới nhất",
        ],
        product: {
            tagline: "Hai app. Mac ghi hình và gửi đi. iPad là trung tâm điều khiển, nơi mọi nguồn được trộn lại và buổi stream được phát đi.",
            buttonLabels: [
                "Tải cho Mac",
                "TestFlight",
                "GitHub",
            ],
            iconAlt: "Biểu tượng app Panda Stream: một chú gấu trúc ló đầu qua chiếc iPad, tay cầm micro",
            screenshots: [
                {
                    alt: "Panda Stream trên iPad: màn hình và camera của Mac ở bên trái, Stream Preview với bong bóng camera ở bên phải, các nút cảnh ở bên dưới",
                    caption: "Studio trên iPad: nguồn vào bên trái, Stream Preview bên phải",
                },
                {
                    alt: "Cảnh Side by Side: màn hình Mac và camera nằm cạnh nhau trong Stream Preview",
                    caption: "Các cảnh: Screen, Screen + Cam, Camera, Side by Side, Be Right Back",
                },
                {
                    alt: "Đang live: đồng hồ, bitrate và số khung hình bị rớt cạnh nút End, và một Stream Preview màu đỏ",
                    caption: "Đang live, với đồng hồ, bitrate và số khung hình bị rớt",
                },
                {
                    alt: "Panda Stream Sender trên Mac ở chế độ Sáng: đang stream tới iPad, đã cho phép Ghi màn hình, một iPad tin cậy",
                    caption: "Panda Stream Sender chạy trên Mac",
                },
                {
                    alt: "Mac hỏi iPad có được xem màn hình không và hiện một mã ghép đôi sáu chữ số để so với iPad",
                    caption: "Ghép đôi một lần: cho phép iPad nếu hai bên hiện cùng một mã",
                },
                {
                    alt: "Cài đặt trên iPad: stream key được lưu trong Chuỗi khóa, server đích và Mac đang kết nối",
                    caption: "Cài đặt: đích stream và tùy chọn Mac",
                },
            ],
            features: [
                {
                    title: "Màn hình Mac sang iPad",
                    text: "Panda Stream Sender ghi lại một màn hình, một cửa sổ, hoặc một màn hình có ẩn các app được chọn, cùng âm thanh hệ thống của Mac.",
                },
                {
                    title: "Camera và micro",
                    text: "Dùng camera và micro của Mac, kể cả webcam USB hoặc iPhone qua Continuity Camera. iPad cũng nhận được webcam USB như DJI Osmo Pocket.",
                },
                {
                    title: "Các cảnh",
                    text: "Screen, Screen + Cam, Camera, Side by Side và Be Right Back, có hiệu ứng chuyển mờ. Chạm vào nút cảnh để chuyển.",
                },
                {
                    title: "Tự động zoom và con trỏ",
                    text: "Zoom khi nhấp, zoom bám theo và kính lúp. Con trỏ được vẽ lại trên iPad, có hiệu ứng nhịp khi nhấp.",
                },
                {
                    title: "Bộ trộn âm thanh",
                    text: "Trộn mic của iPad, mic của Mac và âm thanh của Mac, có chỉnh lệch để khớp khẩu hình.",
                },
                {
                    title: "Lên sóng",
                    text: "Stream lên Twitch, YouTube hoặc bất kỳ server RTMPS nào. Stream key của bạn nằm trong Chuỗi khóa của iPad.",
                },
                {
                    title: "Chat trực tiếp",
                    text: "Xem chat Twitch, hoặc chat YouTube bằng API key của riêng bạn, trong một bảng chỉ bạn nhìn thấy.",
                },
                {
                    title: "Nhẹ cho Mac",
                    text: "Mac không bao giờ phải ghép cảnh. Trong các bài thử, app gửi dùng 10 đến 28% của một nhân CPU khi stream.",
                },
            ],
            diagram: {
                alt: "Sơ đồ kiến trúc. MacBook chạy Panda Stream Sender: ghi màn hình, âm thanh hệ thống, camera và micro của Mac, cùng cú nhấp và con trỏ đi vào bộ mã hóa phần cứng và được mã hóa theo từng phiên. Media UDP đã mã hóa và một kênh điều khiển TCP đi tới iPad. iPad Pro chạy Panda Stream: giải mã bảo mật và giải mã phần cứng, camera và micro USB, bộ trộn âm thanh, compositor Metal, mã hóa H.264 và AAC và bộ phát RTMPS. Đầu ra đi tới Twitch, YouTube hoặc bất kỳ server RTMPS nào, và chat trực tiếp quay trở lại.",
                caption: "Từ Mac, qua iPad, tới các nền tảng livestream.",
            },
            install: [
                "Mac: tải DMG, kéo Panda Stream Sender vào Applications và mở nó. App nằm trên thanh menu.",
                "Cho phép Ghi màn hình khi macOS hỏi, rồi thoát và mở lại app.",
                "iPad: cài TestFlight từ App Store, mở link TestFlight trên iPad, chạm Chấp nhận, rồi Cài đặt.",
                "Ghép đôi: trên iPad chạm Mac và chọn Mac của bạn, kiểm tra mã có khớp không, rồi dán stream key vào Settings và chạm Go Live.",
            ],
            requirements: [
                "Một máy Mac dùng Apple silicon và chạy macOS 14 trở lên.",
                "Một iPad chạy iPadOS 17 trở lên. Nên dùng iPad Pro có cổng USB-C để cắm được webcam.",
                "Cả hai dùng cùng một mạng Wi-Fi.",
                "Một stream key cho Twitch hoặc YouTube, hoặc bất kỳ server RTMPS nào.",
            ],
            guideLabels: [
                "Tải và cài đặt",
                "Tự chạy",
                "Đăng nhập YouTube bằng Google client của riêng bạn",
                "Bảo mật",
                "Website dự án",
            ],
        },
    },
};
