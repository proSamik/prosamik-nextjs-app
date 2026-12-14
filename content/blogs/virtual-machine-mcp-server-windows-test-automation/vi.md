---
title: Cách thiết lập MCP server máy ảo để tự động hóa test trên Windows
seoTitle: Test Windows bằng MCP server máy ảo: hướng dẫn
description: Cách cho agent test app Windows trên mọi hypervisor: kiến trúc, thiết kế test case, golden image, cái gì chạy ở đâu và giới hạn của agent điều khiển GUI.
category: Tự động hóa test bằng VM
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: mcp server máy ảo
keywords: [mcp server máy ảo, tự động hóa test windows vm, ai agent test gui, golden image, parallels vs utm vs vmware fusion, hyper-v mcp]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, nên một lần agent test lỗi có thể thành clip ngắn đính vào bug report.
rankizzBlurb: Rankizz theo dõi bài hướng dẫn của bạn có lên hạng và được AI search trích dẫn hay không, qua web app, REST API và MCP server.
---

Bài này nói về cách thiết kế bộ test, không phải cài một công cụ riêng lẻ. Cuối bài bạn sẽ có một mô hình chạy được trên mọi hypervisor: agent chạy trên máy host, nói chuyện MCP qua HTTP với một server trong máy ảo Windows, khôi phục image sạch trước mỗi lần chạy, rồi xuất báo cáo pass/fail kèm ảnh chụp màn hình làm bằng chứng. Phần mình thực sự cài và chạy là Windows-MCP trong UTM trên Mac. Muốn xem phần đó thì đọc [hướng dẫn cài đặt](/blogs/windows-mcp-server-for-mac-utm-vm), còn cách điều khiển UTM nằm trong [bài về UTM](/blogs/utm-mcp-server-windows-test-automation). Ở đây mình đứng ở mức tổng quát hơn, để áp dụng được cho Parallels, VMware Fusion, Hyper-V hoặc VM trên cloud.

![Sơ đồ: máy chủ agent, là Mac hoặc CI runner, giữ agent và thông tin đăng nhập model, prompt test và kết quả mong đợi, báo cáo, và quyền điều khiển hypervisor. Nó nói chuyện MCP qua HTTP với Windows-MCP server trong VM Windows, server điều khiển app đang test cùng file đầu vào và gửi lại screenshot. Trước mỗi lần chạy, máy chủ khôi phục golden image: tự đăng nhập, server chạy khi đăng nhập, tạm dừng cập nhật, không có secret.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## Trả lời nhanh

1. Chọn hypervisor có CLI để start, stop, snapshot, và có mạng mà máy host truy cập được.
2. Dựng một golden image Windows: hệ điều hành, app cần test, MCP server tự chạy khi đăng nhập, một user dùng một lần, rồi chụp snapshot.
3. Chạy agent trên host, không chạy trong VM. Nó kết nối tới `http://<vm-ip>:<port>/mcp`.
4. Mỗi lần chạy: khôi phục golden image, boot, đợi server trả lời, chạy một prompt có tính xác định, lưu báo cáo và ảnh chụp, rồi tắt máy.
5. Test fail là một kết quả cần người xem lại, chưa phải phán quyết. Chạy lại một lần trước khi tin.

## Kiến trúc

Máy host chứa agent gọi MCP qua streamable HTTP, còn server trong VM là bên thao tác click.

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

Vì sao agent nên ở lại host: nó giữ thông tin đăng nhập, repo và quyền truy cập model của bạn. VM không nên chứa thứ nào trong đó. VM chỉ có app và một desktop. Agent không bao giờ cần đăng nhập vào VM, trừ qua các MCP tool.

Mình chạy đúng như vậy với MacBook làm host, UTM, và guest Windows 11 ARM trên Shared Network của UTM (địa chỉ dạng `192.168.x.x`). Server là `windows-mcp 0.8.9` ở cổng 8000, và một GET tới `/mcp` trả về `400 Bad Request: Missing session ID`, nhờ vậy mình biết đường từ host tới VM đã thông. Mọi điều dưới đây về các hypervisor khác là kiến thức chung và tài liệu của nhà cung cấp, không phải từ các lần chạy của mình.

## Chọn hypervisor

Chọn theo thứ bạn cần tự động hóa và nơi host chạy, đừng chọn theo thương hiệu.

| Lựa chọn | Phù hợp với | Cần lưu ý |
|---|---|---|
| UTM (Mac) | Miễn phí, Windows 11 ARM trên Apple Silicon, có `utmctl` để viết script | Windows x86 chạy giả lập nên chậm. Mình dùng UTM. |
| Parallels Desktop (Mac) | Mượt, hỗ trợ Windows tốt, có công cụ dòng lệnh | Trả phí. Mình chưa dùng nó cho việc này. |
| VMware Fusion (Mac) | Quy trình VM quen thuộc, có công cụ dòng lệnh | Giấy phép. Mình chưa dùng nó cho việc này. |
| Hyper-V (host Windows) | Host Windows hoặc CI runner, có checkpoint | Cần host Windows. Mình chưa test. |
| VM Windows trên cloud | Lặp lại được, không tốn tài nguyên máy, chạy được trong CI | Tốn tiền khi đang chạy, và mạng phải khóa chặt thật sự. Mình chưa test. |

Dù chọn gì, hãy kiểm tra bốn điều trong tài liệu trước khi quyết: có start và stop từ script được không, có snapshot và restore từ script được không, host có truy cập được một cổng trong guest không, và nó có chạy được kiến trúc Windows mà app của bạn cần không. Nếu bất kỳ câu nào trả lời là "chỉ làm được trên GUI" thì bộ test sẽ không chạy tự động được.

## Thiết kế golden image

Golden image là một snapshot mà bạn không bao giờ test trực tiếp bên trong. Mỗi lần chạy đều bắt đầu từ một bản sao của nó, nên hãy dựng cẩn thận và giữ nhỏ gọn.

- Một bản Windows mới, app cần test đã cài nhưng chưa từng mở, trừ khi test đó nói về lần mở đầu tiên.
- MCP server của Windows tự chạy khi đăng nhập. Trên VM của mình, mình làm bằng `windows-mcp install`, lệnh này tạo một scheduled task tên `windows-mcp-server`.
- Tự động đăng nhập cho một user local dùng một lần, nếu không thì login task sẽ không bao giờ chạy sau khi boot nguội.
- Tạm dừng update, để Windows Update không tự bắt đầu giữa lúc test.
- Không tài khoản cá nhân, không đăng nhập trình duyệt, không secret.

Sau đó chụp snapshot hoặc export, và đặt tên kèm ngày. Khi app hoặc phiên bản server đổi, hãy dựng image mới thay vì vá image cũ.

## Cái gì chạy trong VM, cái gì chạy trên host

Chỉ đặt vào VM những thứ bắt buộc phải thấy desktop Windows.

| Trong VM | Trên host |
|---|---|
| App cần test | Agent và thông tin đăng nhập model |
| MCP server | Các prompt test và kết quả mong đợi |
| File đầu vào mà app mở | Báo cáo, ảnh chụp và log |
| Không gì khác | Điều khiển hypervisor (start, stop, restore) |

Server cũng có thể chạy PowerShell và sửa registry trong VM. Windows-MCP liệt kê các tool như `PowerShell`, `FileSystem` và `Registry`. Với test UI thì bạn hiếm khi cần chúng, và upstream có tài liệu về `--exclude-tools` để tắt bớt tool. Mình chưa chạy flag này, nên hãy tự thử trước khi dựa vào nó. Ít tool hơn cũng nghĩa là agent có ít cách đi lạc hơn.

## Viết test case để agent chạy được

Một test tốt cho agent là một kịch bản có các bước kiểm tra, không phải một mục tiêu. Mục tiêu mơ hồ sẽ cho ra mỗi lần chạy một kiểu.

- Đưa các bước có đánh số. "Bấm Save" tốt hơn "lưu file".
- Nêu kết quả mong đợi của từng bước bằng thứ mà màn hình xác nhận được: chữ trên thanh tiêu đề, một thông báo, một tên file.
- Yêu cầu chụp màn hình sau mỗi bước quan trọng, và chụp trạng thái cuối.
- Nói rõ những gì nó không được làm: không PowerShell, không cài phần mềm, không click ra ngoài app.
- Yêu cầu kết quả có cấu trúc: bảng gồm bước, mong đợi, thực tế, PASS hoặc FAIL.
- Bảo nó dừng ở lần fail đầu tiên và báo nội dung lỗi.

Ảnh chụp màn hình chính là bằng chứng. Một PASS từ agent mà không có ảnh chỉ là lời tuyên bố. Một PASS kèm ảnh thông báo thành công thì người ta kiểm tra được trong năm giây.

## Vòng lặp chạy test

Vòng lặp giống nhau trên mọi hypervisor. Chỉ ba dòng liên quan tới hypervisor là đổi.

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

Kiểm tra `400` là cổng báo sẵn sàng. Đó là thứ server của mình trả về cho một GET thường khi nó khỏe. Nếu phiên bản server của bạn trả lời khác, cứ dùng thứ bản build của bạn trả về. Các dòng về hypervisor bạn tự điền. Parallels, VMware Fusion và Hyper-V đều có công cụ dòng lệnh hoặc cmdlet cho snapshot, nhưng mình chưa chạy, nên hãy đọc tài liệu của chúng để lấy đúng lệnh. Với UTM, tài liệu liệt kê `utmctl snapshot restore`, có nói thêm trong [bài về UTM](/blogs/utm-mcp-server-windows-test-automation).

## Giới hạn và test chập chờn

Agent điều khiển GUI chậm hơn và kém chắc chắn hơn unit test, nên hãy dự trù trước.

- Nó có thể đọc sai màn hình hoặc click nhầm chỗ, vì vậy hãy chạy hai lần các kiểm tra quan trọng trước khi tin một lần fail.
- Một hộp thoại modal, một toast hay lời nhắc update có thể làm hỏng cả lần chạy. Golden image nên tắt những thứ nào tắt được.
- Độ phân giải và tỷ lệ scale màn hình làm thay đổi thứ agent nhìn thấy. Hãy cố định màn hình của VM.
- Thời gian không đều. Hãy chờ một trạng thái ("đợi tới khi hộp thoại Save hiện ra") thay vì sleep cố định. Windows-MCP có các tool `Wait` và `WaitFor`.
- Nó sẽ không tìm ra bug mà nó không được bảo đi tìm. Đây không phải QA khám phá.
- Chi phí và thời gian tăng theo từng ảnh chụp, nên hãy giữ mỗi test case ngắn.

Mình chưa đo mức chập chờn trên bất kỳ app nào, và mình sẽ không bịa ra con số. Hãy tự đo: chạy cùng một case mười lần rồi đếm.

## Xử lý sự cố

| Bạn thấy gì | Nguyên nhân | Cách sửa |
|---|---|---|
| Vòng chờ sẵn sàng không bao giờ thấy `400` | VM còn đang boot, task của server chưa chạy, hoặc cổng bị chặn | Kiểm tra task `windows-mcp-server`, rule firewall và tự động đăng nhập. |
| `Microsoft Visual C++ 14.0 or greater is required` khi build `pyyaml` | Windows ARM64 chưa có package build sẵn | Dùng `uvx --python 3.12 --no-build-package cryptography ...`. |
| Cùng một test lúc pass lúc fail | Timing UI chập chờn hoặc có popup | Dùng bước chờ trạng thái, chạy lại một lần, sửa image. |
| Agent sửa những file nó không được sửa | Tool quá rộng | Loại `PowerShell` và `Registry`, khôi phục golden image. |
| Lần chạy để app ở trạng thái xấu | Bạn bỏ qua bước restore | Luôn restore trước mỗi lần chạy, đừng chỉ restore sau khi chạy. |

## Bảo mật

Cổng MCP là một bộ điều khiển từ xa cho cả VM. Mình khởi động server với `--allow-insecure-remote`, nghĩa là không có xác thực, nên cô lập mạng là lớp bảo vệ duy nhất. Với CI hay cloud, đừng mở cổng này ra internet. Hãy đặt VM trong một mạng riêng mà chỉ host chạy agent truy cập được, dùng user dùng một lần, restore golden image sau mỗi lần chạy, và đừng để secret trong đó. Upstream có tài liệu về `--auth-key`, allowlist IP và các tùy chọn TLS, những thứ mình chưa chạy. Với bất cứ thứ gì dùng chung, hãy đọc README của Windows-MCP và tự test trước khi tin tưởng. Để dừng server, hãy dừng scheduled task hoặc chạy `windows-mcp uninstall`.

## Thử với agent

Lưu đoạn này thành `tests/save-file.md` và đổi tên app cho phù hợp. Nó được viết cho một golden image vừa được khôi phục.

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

Khi một case fail, bằng chứng có thể là một bản quay. [Subclip](subclip:inline-failing-step-clip) là trình edit video bằng AI có thể kết nối MCP server, nên bạn có thể cắt bản quay lần chạy xuống đúng bước bị lỗi.

## Câu hỏi thường gặp

### MCP server máy ảo là gì?

Đó là một MCP server chạy bên trong VM, để agent ở bên ngoài VM điều khiển desktop của hệ điều hành guest bằng các tool. VM chứa app, còn agent ở lại trên host.

### Hypervisor nào tốt nhất cho việc này?

Cái cho bạn start, stop và restore bằng script, và truy cập được một cổng trong guest. Mình dùng UTM trên Mac. Parallels, VMware Fusion, Hyper-V và VM trên cloud đều hợp với cùng mô hình này, nhưng mình chưa test chúng cho việc này.

### Có nên chạy agent bên trong VM không?

Không. Hãy để agent trên host để thông tin đăng nhập không lọt vào VM, và kết nối nó tới MCP server của VM qua HTTP.

### Tôi có chạy được cái này trong CI không?

Mô hình này cho phép: restore image, boot, đợi, chạy, báo cáo. Mình mới chỉ chạy thủ công trên Mac. CI runner cần một VM mà nó điều khiển được và một mạng riêng tới VM đó.

### Test GUI bằng agent đáng tin tới đâu?

Kém hơn test viết bằng script. Hãy coi một lần fail là thứ cần xác nhận lại, chạy lại các case quan trọng và giữ bằng chứng. Mình không có số liệu, nên bạn hãy tự đo trên app của mình.

## Bước tiếp theo

Hãy dựng bộ test này một lần trên một hypervisor trước. Phần cài đặt Windows nằm ở [cách thiết lập Windows MCP server trên Mac](/blogs/windows-mcp-server-for-mac-utm-vm), còn chi tiết UTM ở [bài về UTM](/blogs/utm-mcp-server-windows-test-automation). Nếu app của bạn còn chạy trên nền tảng khác, cùng mô hình này áp dụng được cho [VM Linux](/blogs/virtual-machine-mcp-server-linux-test-automation) và [VM macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).
