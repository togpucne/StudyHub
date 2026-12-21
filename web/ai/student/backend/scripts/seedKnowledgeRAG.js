import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import KnowledgeChunk from '../models/ai/knowledgeChunk.model.js';
import { chunkText } from '../utils/rag/chunker.js';
import { embedManyTexts } from '../services/rag/embeddingService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });  

const KNOWLEDGE_DOCUMENTS = [
  {
    documentTitle: 'Thuật toán Sắp xếp Nhanh QuickSort và Phân tích Độ phức tạp',
    category: 'DSA',
    rawText: `Thuật toán QuickSort (Sắp xếp nhanh) là một thuật toán sắp xếp dựa trên mô hình Chia để trị (Divide and Conquer), được phát minh bởi Tony Hoare vào năm 1959.

Nguyên lý hoạt động cốt lõi của QuickSort:
1. Chọn phần tử chốt (Pivot): Chọn một phần tử từ mảng làm chốt. Có nhiều chiến lược chọn pivot: chọn phần tử đầu tiên, phần tử cuối cùng, phần tử ở giữa, hoặc chọn ngẫu nhiên (Randomized QuickSort) để tránh trường hợp xấu nhất.
2. Phân hoạch (Partitioning): Sắp xếp lại mảng sao cho tất cả các phần tử nhỏ hơn hoặc bằng pivot được di chuyển về bên trái của pivot, và tất cả các phần tử lớn hơn pivot được chuyển về bên phải. Sau bước phân hoạch, pivot đã nằm ở vị trí chính xác tuyệt đối trong mảng đã sắp xếp. Hai lược đồ phân hoạch phổ biến nhất là Lomuto Partition Scheme và Hoare Partition Scheme.
3. Đệ quy (Recursion): Đệ quy áp dụng thuật toán QuickSort cho mảng con bên trái (nhỏ hơn pivot) và mảng con bên phải (lớn hơn pivot).

Độ phức tạp thuật toán (Complexity Analysis):
- Độ phức tạp thời gian tốt nhất (Best Case): O(N log N), xảy ra khi pivot luôn chia mảng thành hai nửa có kích thước xấp xỉ bằng nhau.
- Độ phức tạp thời gian trung bình (Average Case): O(N log N) với hằng số ẩn rất nhỏ, thực tế chạy nhanh hơn MergeSort và HeapSort trên hầu hết phần cứng hiện đại do tính chất tận dụng bộ nhớ đệm (Cache Locality).
- Độ phức tạp thời gian xấu nhất (Worst Case): O(N^2), xảy ra khi pivot chọn luôn là phần tử nhỏ nhất hoặc lớn nhất liên tục (ví dụ: mảng đã được sắp xếp sẵn nhưng luôn chọn phần tử cuối làm pivot).
- Độ phức tạp không gian (Space Complexity): O(log N) trong trường hợp trung bình để lưu trữ các khung ngăn xếp gọi đệ quy (Call Stack).
- Tính chất: QuickSort là thuật toán sắp xếp tại chỗ (In-place sort) nhưng không ổn định (Unstable sort).`,
  },
  {
    documentTitle: 'Thuật toán Tìm đường đi ngắn nhất Dijkstra',
    category: 'DSA',
    rawText: `Thuật toán Dijkstra được phát minh bởi nhà khoa học máy tính Edsger W. Dijkstra vào năm 1956, dùng để giải quyết bài toán tìm đường đi ngắn nhất từ một đỉnh nguồn duy nhất (Single-source shortest path) đến tất cả các đỉnh còn lại trong đồ thị có trọng số không âm.

Nguyên lý hoạt động của Dijkstra:
1. Khởi tạo mảng khoảng cách: Đặt khoảng cách từ đỉnh nguồn đến chính nó bằng 0, và khoảng cách đến tất cả các đỉnh khác là vô cùng (Infinity).
2. Tập hợp đỉnh chưa xét: Duy trì một tập hợp hoặc hàng đợi ưu tiên (Priority Queue / Min-Heap) chứa các đỉnh kèm theo khoảng cách tạm thời nhỏ nhất hiện tại.
3. Chiến lược tham lam (Greedy Strategy): Ở mỗi bước, chọn đỉnh u chưa được xử lý có khoảng cách nhỏ nhất từ nguồn. Đánh dấu u đã được thăm.
4. Kỹ thuật nới lỏng cạnh (Edge Relaxation): Với mỗi đỉnh kề v của u, kiểm tra xem nếu đi qua u đến v có ngắn hơn khoảng cách hiện tại dist[v] hay không: nếu dist[u] + weight(u, v) < dist[v] thì cập nhật dist[v] = dist[u] + weight(u, v) và đẩy đỉnh v cùng khoảng cách mới vào Min-Heap.
5. Lặp lại cho đến khi tất cả các đỉnh có thể đến được đã được xét hoặc hàng đợi ưu tiên rỗng.

Độ phức tạp và Điều kiện áp dụng:
- Độ phức tạp thời gian: O((V + E) log V) khi triển khai bằng Min-Heap nhị phân, trong đó V là số đỉnh và E là số cạnh.
- Độ phức tạp không gian: O(V) để lưu trữ mảng khoảng cách và cấu trúc dữ liệu Priority Queue.
- Hạn chế sống còn: Thuật toán Dijkstra KHÔNG hoạt động chính xác trên đồ thị có cạnh mang trọng số âm hoặc chu trình âm (Negative Cycles). Trong trường hợp có trọng số âm, phải sử dụng thuật toán Bellman-Ford hoặc Floyd-Warshall.`,
  },
  {
    documentTitle: 'Cây Tìm kiếm Nhị phân Cân bằng AVL Tree',
    category: 'DSA',
    rawText: `Cây AVL (Adelson-Velsky và Landis) là một cây tìm kiếm nhị phân tự cân bằng (Self-balancing Binary Search Tree), trong đó độ cao của hai cây con của bất kỳ nút nào chỉ được phép chênh lệch nhau tối đa là 1.

Hệ số cân bằng (Balance Factor):
- Hệ số cân bằng của nút N được tính bằng: BalanceFactor(N) = Height(LeftSubtree) - Height(RightSubtree).
- Cây được coi là cân bằng khi và chỉ khi BalanceFactor(N) thuộc tập {-1, 0, 1} tại mọi nút.
- Nếu sau một thao tác chèn (Insert) hoặc xóa (Delete), hệ số cân bằng của một nút trở thành +2 hoặc -2, cây bị mất cân bằng và bắt buộc phải thực hiện các phép xoay (Rotations) để phục hồi cấu trúc AVL.

Bốn trường hợp mất cân bằng và phép xoay:
1. Left-Left (LL): Cây con trái của nút trái bị lệch. Khắc phục bằng một phép Xoay phải (Right Rotation) tại nút mất cân bằng.
2. Right-Right (RR): Cây con phải của nút phải bị lệch. Khắc phục bằng một phép Xoay trái (Left Rotation).
3. Left-Right (LR): Cây con phải của nút trái bị lệch. Khắc phục bằng phép Xoay trái tại con trái, sau đó Xoay phải tại nút mất cân bằng.
4. Right-Left (RL): Cây con trái của nút phải bị lệch. Khắc phục bằng phép Xoay phải tại con phải, sau đó Xoay trái tại nút mất cân bằng.

Độ phức tạp:
- Tìm kiếm (Search), Chèn (Insert), Xóa (Delete): Luôn đảm bảo thời gian O(log N) trong cả trường hợp xấu nhất, khắc phục hoàn toàn nhược điểm suy biến thành danh sách liên kết O(N) của cây nhị phân thông thường.
- Không gian bộ nhớ: O(N) để lưu trữ N nút, mỗi nút cần thêm một trường nhỏ lưu độ cao (Height).`,
  },
  {
    documentTitle: 'Vòng đời và Cơ chế React Hooks: useState, useEffect và useLayoutEffect',
    category: 'Web',
    rawText: `React Hooks ra mắt từ phiên bản React 16.8, cho phép Function Components sử dụng state và các tính năng vòng đời mà không cần viết Class Component.

1. useState:
Cung cấp trạng thái cục bộ cho component. Mỗi khi hàm cập nhật trạng thái được gọi (setState), React xếp lịch trình render lại component. React tự động gom nhóm (automatic batching) nhiều cập nhật state trong cùng một sự kiện để tối ưu hiệu năng.

2. useEffect:
Thực thi các tác vụ phụ (Side Effects) như gọi API, đăng ký lắng nghe sự kiện, thao tác DOM thủ công hoặc thiết lập bộ đếm thời gian (timer).
- Thời điểm kích hoạt: useEffect chạy BẤT ĐỒNG BỘ (Asynchronous) SAU KHI trình duyệt đã hoàn tất việc vẽ (Paint) giao diện lên màn hình. Nhờ đó, nó không chặn luồng render của giao diện người dùng.
- Dependency Array: Mảng phụ thuộc rỗng [] biểu thị effect chỉ chạy một lần khi component mount. Nếu truyền các biến [propA, stateB], effect sẽ chạy lại mỗi khi một trong các giá trị này thay đổi.
- Cleanup function: Hàm dọn dẹp trả về trong effect sẽ chạy trước khi effect mới được gọi hoặc khi component unmount, giúp giải phóng bộ nhớ và hủy kết nối (unsubscribe).

3. useLayoutEffect:
Khác với useEffect, useLayoutEffect chạy ĐỒNG BỘ (Synchronous) NGAY SAU KHI React cập nhật DOM nhưng TRƯỚC KHI trình duyệt vẽ (Paint) lên màn hình.
- Ứng dụng: Chỉ nên dùng khi cần đo đạc kích thước phần tử DOM (getBoundingClientRect, scroll position) hoặc sửa đổi DOM để tránh hiện tượng nhấp nháy giao diện (visual flicker). Do chạy đồng bộ, nếu xử lý tác vụ nặng trong useLayoutEffect sẽ làm đơ trình duyệt.

4. useMemo và useCallback:
- useMemo(fn, deps): Ghi nhớ kết quả tính toán tốn kém (expensive calculation) để không phải tính lại ở mỗi lần render nếu deps không đổi.
- useCallback(fn, deps): Ghi nhớ tham chiếu của hàm (function reference) để tránh tạo lại hàm mới, giúp component con bọc bởi React.memo không bị re-render thừa.`,
  },
  {
    documentTitle: 'Cơ chế Virtual DOM và Thuật toán Reconciliation trong React',
    category: 'Web',
    rawText: `Virtual DOM (DOM ảo) là một biểu diễn trừu tượng nhẹ bằng JavaScript Object của DOM thật (Real DOM) trong trình duyệt, được React lưu trữ trong bộ nhớ RAM.

Tại sao cần Virtual DOM?
Việc thao tác trực tiếp và liên tục trên Real DOM rất tốn kém tài nguyên vì trình duyệt phải liên tục thực hiện các bước: Recalculate Styles, Layout (Reflow), và Repaint. Virtual DOM cho phép React tính toán hàng loạt thay đổi trước trong bộ nhớ và chỉ áp dụng những thay đổi tối thiểu lên Real DOM.

Quy trình hoạt động (Reconciliation):
1. Tạo Virtual DOM Tree: Khi state hoặc props thay đổi, React gọi hàm render để tạo ra một cây Virtual DOM mới.
2. So sánh sai khác (Diffing Algorithm): React so sánh cây Virtual DOM mới với cây Virtual DOM cũ trước đó. Thuật toán Diffing heuristic của React giảm độ phức tạp từ O(N^3) xuống O(N) nhờ hai giả định:
   - Hai phần tử có kiểu khác nhau (ví dụ: <div> chuyển thành <span>) sẽ tạo ra hai cây hoàn toàn khác nhau, React sẽ hủy bỏ toàn bộ cây cũ và tạo mới cây mới.
   - Lập trình viên có thể chỉ định phần tử con nào là ổn định giữa các lần render thông qua thuộc tính 'key'.
3. Ý nghĩa quan trọng của 'key' trong danh sách: Thuộc tính key định danh duy nhất cho mỗi phần tử. Nếu không có key hoặc dùng index của mảng làm key khi mảng bị thêm/xóa/sắp xếp lại, React sẽ so sánh sai, dẫn đến việc re-render toàn bộ danh sách hoặc làm hỏng trạng thái nội bộ của form input.
4. Ghi nhận thay đổi (Batching & Patching): Sau khi tìm ra các sai khác (diffs), React tổng hợp thành một bản vá và áp dụng lên Real DOM trong một lượt duy nhất.`,
  },
  {
    documentTitle: 'Các loại liên kết SQL JOIN và Bản chất hoạt động trong RDBMS',
    category: 'Database',
    rawText: `Trong hệ quản trị cơ sở dữ liệu quan hệ (RDBMS), SQL JOIN được sử dụng để kết hợp các hàng từ hai hay nhiều bảng dựa trên một cột chung (thường là khóa chính Primary Key và khóa ngoại Foreign Key).

Các loại SQL JOIN phổ biến:
1. INNER JOIN:
Chỉ trả về các bản ghi có giá trị khớp nhau ở cả hai bảng. Nếu một hàng trong bảng A không có hàng tương ứng ở bảng B thỏa mãn điều kiện ON, hàng đó sẽ bị loại bỏ khỏi kết quả.

2. LEFT JOIN (LEFT OUTER JOIN):
Trả về TOÀN BỘ các bản ghi từ bảng bên trái (Left table), cùng với các bản ghi khớp từ bảng bên phải (Right table). Nếu một bản ghi bên trái không tìm thấy bản ghi khớp ở bảng phải, các cột của bảng phải sẽ được điền giá trị NULL.

3. RIGHT JOIN (RIGHT OUTER JOIN):
Trả về toàn bộ các bản ghi từ bảng bên phải, cùng các bản ghi khớp từ bảng bên trái. Nếu không có bản ghi khớp bên trái, các cột bên trái sẽ mang giá trị NULL. (Thực tế thường ưu tiên viết lại bằng LEFT JOIN để câu truy vấn dễ đọc từ trái qua phải).

4. FULL OUTER JOIN:
Trả về tất cả các bản ghi khi có sự trùng khớp ở một trong hai bảng. Nghĩa là kết hợp kết quả của cả LEFT JOIN và RIGHT JOIN. Nếu một bản ghi ở bảng này không có bản ghi tương ứng ở bảng kia, các cột thiếu sẽ nhận giá trị NULL.

5. CROSS JOIN (Tích Descartes):
Trả về tích Descartes của hai bảng, nghĩa là mỗi hàng của bảng A kết hợp với mọi hàng của bảng B. Nếu bảng A có M hàng và bảng B có N hàng, kết quả sẽ có M * N hàng. Không cần mệnh đề ON.

Nguyên lý thực thi nội bộ (Execution Engines):
RDBMS tối ưu hóa JOIN thông qua 3 giải thuật chính: Nested Loop Join (thích hợp khi một bảng nhỏ và bảng kia có index), Hash Join (dùng cho bảng lớn không có index sắp xếp), và Merge Join (cực nhanh khi cả hai bảng đều đã được sắp xếp sẵn theo cột join).`,
  },
  {
    documentTitle: 'Bản chất Chỉ mục B-Tree và Tối ưu hóa Truy vấn Cơ sở dữ liệu',
    category: 'Database',
    rawText: `Chỉ mục cơ sở dữ liệu (Database Index) là cấu trúc dữ liệu phụ trợ giúp tăng tốc độ tìm kiếm, truy xuất dữ liệu trong bảng mà không cần phải quét tuần tự toàn bộ bảng (Full Table Scan).

Cấu trúc B-Tree và B+ Tree:
Hầu hết các hệ quản trị CSDL quan hệ như PostgreSQL, MySQL (InnoDB), Oracle sử dụng cấu trúc B+ Tree cho chỉ mục mặc định:
- Nút lá liên kết kép: Trong B+ Tree, chỉ có các nút lá (Leaf nodes) mới lưu trữ con trỏ trỏ đến bản ghi thực tế (Row ID) hoặc toàn bộ dữ liệu dòng (Clustered Index). Các nút cha bên trên chỉ lưu trữ khóa dẫn đường (Key) và con trỏ điều hướng.
- Danh sách liên kết hai chiều giữa các nút lá: Cho phép thực hiện các truy vấn tìm kiếm theo khoảng (Range Queries như BETWEEN, >, <, ORDER BY) cực kỳ nhanh chóng bằng cách duyệt tuần tự trên các nút lá sau khi đã tìm được nút đầu khoảng với O(log N).

Phân biệt Clustered Index và Non-Clustered Index:
- Clustered Index (Chỉ mục cụm): Dữ liệu vật lý của các dòng trong bảng được lưu trữ và sắp xếp theo đúng thứ tự của chỉ mục này. Mỗi bảng CHỈ CÓ DUY NHẤT một Clustered Index (thường chính là Khóa chính Primary Key).
- Non-Clustered Index (Chỉ mục phụ / thứ cấp): Tồn tại độc lập với dữ liệu bảng, cấu trúc B-Tree riêng biệt chứa giá trị cột chỉ mục và một con trỏ trỏ đến dòng dữ liệu thực tế (hoặc trỏ đến khóa chính trong bảng Clustered). Một bảng có thể có nhiều Non-Clustered Index.

Chi phí đánh đổi khi sử dụng Index:
- Tăng tốc độ đọc (SELECT): Giảm thời gian tìm kiếm từ O(N) xuống O(log N).
- Làm chậm thao tác ghi (INSERT, UPDATE, DELETE): Mỗi khi dữ liệu thay đổi, CSDL phải tốn công tính toán, phân tách nút (Page Split) và cập nhật lại tất cả các cây B-Tree của các index liên quan.
- Tốn dung lượng đĩa và RAM: Index cần lưu trữ trên đĩa và được nạp vào Buffer Pool để đạt hiệu năng tối đa.`,
  },
  {
    documentTitle: 'Thuộc tính ACID trong Hệ quản trị Cơ sở dữ liệu và Giao dịch Transactions',
    category: 'Database',
    rawText: `ACID là tập hợp 4 thuộc tính cốt lõi đảm bảo các giao dịch (Transactions) trong hệ quản trị cơ sở dữ liệu được xử lý một cách đáng tin cậy, an toàn ngay cả khi xảy ra sự cố phần cứng, mất điện hay lỗi phần mềm.

1. A - Atomicity (Tính nguyên tử):
Nguyên tắc "Tất cả hoặc không gì cả" (All or Nothing). Một transaction bao gồm nhiều câu lệnh; nếu tất cả các câu lệnh thành công, giao dịch sẽ được Lưu (Commit). Nếu có bất kỳ câu lệnh nào thất bại, toàn bộ các thay đổi trước đó sẽ bị Hủy bỏ (Rollback) và đưa CSDL về trạng thái nguyên vẹn ban đầu. Ví dụ: Chuyển tiền từ tài khoản A sang B gồm trừ tiền A và cộng tiền B; nếu trừ tiền A thành công nhưng cộng tiền B lỗi thì giao dịch bị rollback.

2. C - Consistency (Tính nhất quán):
Một transaction chỉ có thể chuyển cơ sở dữ liệu từ một trạng thái hợp lệ này sang một trạng thái hợp lệ khác. Tất cả các ràng buộc toàn vẹn dữ liệu (Constraints, Foreign Keys, Triggers, Cascades) phải luôn được thỏa mãn trước và sau khi transaction hoàn tất.

3. I - Isolation (Tính cô lập):
Đảm bảo các transaction thực thi đồng thời (concurrent transactions) không can thiệp, nhìn thấy hoặc làm sai lệch trạng thái trung gian của nhau. Các mức cô lập tiêu chuẩn từ thấp đến cao:
- Read Uncommitted: Dễ bị lỗi Dirty Read (đọc phải dữ liệu chưa commit của giao dịch khác).
- Read Committed: Ngăn chặn Dirty Read, nhưng có thể gặp Non-repeatable Read.
- Repeatable Read: Đảm bảo cùng một truy vấn đọc lại trong transaction luôn trả về cùng kết quả, nhưng có thể gặp Phantom Read.
- Serializable: Mức cô lập cao nhất, xử lý tương đương tuần tự, loại bỏ hoàn toàn các lỗi đồng thời nhưng giảm mạnh hiệu năng (throughput) do khóa dữ liệu (locking).

4. D - Durability (Tính bền vững):
Một khi transaction đã được Commit thành công, mọi dữ liệu thay đổi sẽ được lưu trữ vĩnh viễn trên bộ nhớ bất khả biến (đĩa cứng), ngay cả khi máy chủ gặp sự cố sập nguồn ngay sau đó. Cơ chế bảo đảm tính bền vững thường là ghi nhật ký ghi trước (Write-Ahead Logging - WAL).`,
  },
  {
    documentTitle: 'Bảo mật Ứng dụng Web: Phòng chống SQL Injection và Cross-Site Scripting (XSS)',
    category: 'Security',
    rawText: `Theo chuẩn OWASP Top 10, SQL Injection và XSS là hai trong số các lỗ hổng bảo mật ứng dụng web phổ biến và nguy hiểm nhất.

1. SQL Injection (SQLi):
- Bản chất: Lỗ hổng xảy ra khi ứng dụng nhận dữ liệu đầu vào từ người dùng (User Input) và ghép chuỗi trực tiếp vào câu lệnh SQL mà không qua kiểm tra hay khử độc (Sanitization), cho phép kẻ tấn công chèn các đoạn mã SQL độc hại để thao túng CSDL (đọc dữ liệu nhạy cảm, sửa đổi, xóa bảng, hoặc leo thang đặc quyền).
- Ví dụ kinh điển: SELECT * FROM users WHERE username = '' OR '1'='1' -- AND password = '';
- Biện pháp phòng chống triệt để:
  + Luôn sử dụng Parameterized Queries (Truy vấn tham số hóa) hoặc Prepared Statements. Trình biên dịch CSDL sẽ xử lý tham số hoàn toàn là giá trị dữ liệu (literal value), không thể biến thành lệnh SQL.
  + Sử dụng các thư viện ORM/ODM chuẩn (Sequelize, Prisma, Mongoose) được cấu hình an toàn.
  + Áp dụng nguyên tắc đặc quyền tối thiểu (Least Privilege) cho tài khoản kết nối CSDL của ứng dụng.

2. Cross-Site Scripting (XSS):
- Bản chất: Kẻ tấn công tiêm mã JavaScript độc hại vào trang web. Khi người dùng khác truy cập trang, mã script này tự động thực thi trong trình duyệt của nạn nhân, cho phép đánh cắp Session Cookie, Access Token, hoặc giả mạo hành vi của người dùng.
- Ba dạng XSS chính:
  + Stored XSS (Persistent): Mã độc được lưu vĩnh viễn vào CSDL (ví dụ: trong phần bình luận, bài viết).
  + Reflected XSS: Mã độc được gửi qua tham số URL (query param) và máy chủ phản hồi lại ngay trong trang kết quả mà không lọc.
  + DOM-based XSS: Lỗ hổng phát sinh trực tiếp từ mã JavaScript phía Client xử lý dữ liệu không an toàn (ví dụ: dùng innerHTML, document.write).
- Biện pháp phòng chống:
  + Mã hóa đầu ra (Context-aware Output Encoding): Chuyển đổi các ký tự nhạy cảm như <, >, &, ", ' thành các thực thể HTML an toàn (&lt;, &gt;, v.v.).
  + Cấu hình cờ HttpOnly và Secure cho Cookie chứa token xác thực để JavaScript không thể đọc được qua document.cookie.
  + Thiết lập chính sách bảo mật nội dung HTTP Content Security Policy (CSP) chặt chẽ để chặn thực thi inline script không đáng tin cậy.`,
  },
];

async function seedRAG() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/studyhub';
    console.log('🔄 Đang kết nối MongoDB...');
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ Đã kết nối MongoDB thành công.');

    console.log(`\n📚 Đang xử lý ${KNOWLEDGE_DOCUMENTS.length} tài liệu học thuật cho Vector RAG...`);

    let totalChunksCreated = 0;

    for (const doc of KNOWLEDGE_DOCUMENTS) {
      console.log(`\n--- Phân đoạn tài liệu: "${doc.documentTitle}" (${doc.category}) ---`);

      // 1. Chunking
      const chunks = chunkText(doc.rawText, {
        chunkSize: 420,
        overlap: 60,
      });

      console.log(`  -> Tạo được ${chunks.length} chunks.`);

      // 2. Xóa các chunk cũ của tài liệu này nếu có
      await KnowledgeChunk.deleteMany({ documentTitle: doc.documentTitle });

      // 3. Batch Embedding
      const chunkTexts = chunks.map((c) => c.content);
      console.log(`  -> Đang sinh Vector Embedding qua Google text-embedding-004...`);
      const embeddings = await embedManyTexts(chunkTexts);

      // 4. Lưu vào CSDL
      const docsToInsert = chunks.map((c, idx) => ({
        documentTitle: doc.documentTitle,
        category: doc.category,
        chunkIndex: c.chunkIndex ?? idx,
        content: c.content,
        tokenCount: c.charCount,
        embedding: embeddings[idx],
        isActive: true,
      }));

      await KnowledgeChunk.insertMany(docsToInsert);
      totalChunksCreated += docsToInsert.length;
      console.log(`  ✅ Đã lưu ${docsToInsert.length} vector chunks vào MongoDB.`);
    }

    console.log(`\n🎉 HOÀN THÀNH TẤT CẢ! Tổng cộng đã nạp thành công: ${totalChunksCreated} Knowledge Chunks.`);
    const countInDb = await KnowledgeChunk.countDocuments();
    console.log(`📊 Số lượng bản ghi KnowledgeChunk hiện tại trong DB: ${countInDb}`);

    await mongoose.disconnect();
    console.log('👋 Đã ngắt kết nối CSDL.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Lỗi khi nạp dữ liệu RAG:', error);
    process.exit(1);
  }
}

seedRAG();
