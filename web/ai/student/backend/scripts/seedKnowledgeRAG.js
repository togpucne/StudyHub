import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dns from 'dns';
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
  // ─── 21 TÀI LIỆU HỌC THUẬT MỞ RỘNG CHO STUDYHUB ───────────────────────────
  {
    documentTitle: 'Quy hoạch động (Dynamic Programming): Memoization, Tabulation và Bài toán kinh điển',
    category: 'DSA',
    rawText: `Quy hoạch động (Dynamic Programming - DP) là kỹ thuật thiết kế thuật toán mạnh mẽ nhằm giải quyết các bài toán tối ưu hóa bằng cách chia nhỏ thành các bài toán con chồng lấp (Overlapping Subproblems) và lưu trữ lại kết quả để tránh tính toán lặp lại.

Hai điều kiện cốt lõi để áp dụng Quy hoạch động:
1. Cấu trúc con tối ưu (Optimal Substructure): Lời giải tối ưu của bài toán lớn có thể được xây dựng trực tiếp từ lời giải tối ưu của các bài toán con nhỏ hơn.
2. Bài toán con chồng lấp (Overlapping Subproblems): Trong quá trình đệ quy giải bài toán gốc, cùng một bài toán con xuất hiện và bị gọi lại rất nhiều lần. Khác với Chia để trị (như MergeSort) vốn chia thành các bài toán con độc lập không trùng lặp.

Hai phương pháp triển khai Quy hoạch động:
- Memoization (Top-Down - Ghi nhớ từ trên xuống): Bắt đầu từ bài toán gốc, viết hàm đệ quy tự nhiên kèm một bảng nhớ (HashMap hoặc mảng) để lưu kết quả mỗi trạng thái đã tính. Ưu điểm là dễ tư duy và chỉ tính những trạng thái thực sự cần thiết; nhược điểm là tốn chi phí gọi hàm và bộ nhớ Call Stack (có thể gây tràn ngăn xếp Stack Overflow nếu độ sâu lớn).
- Tabulation (Bottom-Up - Lập bảng từ dưới lên): Khởi tạo các trường hợp cơ sở (Base Cases) rồi dùng vòng lặp điền dần bảng trạng thái từ nhỏ đến lớn theo thứ tự phụ thuộc. Ưu điểm là tối ưu bộ nhớ ngăn xếp, tốc độ thực thi thực tế nhanh hơn và dễ áp dụng kỹ thuật tối ưu không gian (Rolling Array / Space Optimization).

Các bài toán Quy hoạch động kinh điển và ứng dụng thực tế:
- Dãy Fibonacci & Leo cầu thang (Climbing Stairs): Định nghĩa trạng thái dp[i] = dp[i-1] + dp[i-2], độ phức tạp O(N) thời gian và có thể giảm không gian xuống O(1).
- Bài toán cái túi 0/1 (0/1 Knapsack): Tối đa hóa tổng giá trị vật phẩm khi giới hạn trọng lượng W. Công thức chuyển trạng thái dp[i][w] = max(dp[i-1][w], val[i] + dp[i-1][w - wt[i]]), độ phức tạp O(N * W).
- Dãy con chung dài nhất (Longest Common Subsequence - LCS) & Khoảng cách chỉnh sửa (Edit Distance / Levenshtein): Ứng dụng trong công cụ so sánh mã nguồn (git diff), kiểm tra chính tả và tin sinh học (so sánh chuỗi ADN).
- Dãy con tăng dài nhất (Longest Increasing Subsequence - LIS): Giải bằng DP cơ bản O(N^2) hoặc tối ưu bằng Tìm kiếm nhị phân (Binary Search) xuống O(N log N).

Quy trình 4 bước giải mọi bài toán Quy hoạch động:
1. Xác định ý nghĩa của trạng thái dp[...].
2. Tìm công thức chuyển trạng thái (Recurrence Relation).
3. Xác định điều kiện cơ sở (Base Cases) và thứ tự duyệt vòng lặp.
4. Xác định vị trí chứa đáp án cuối cùng và xem xét tối ưu không gian bộ nhớ.`,
  },
  {
    documentTitle: 'Duyệt đồ thị BFS, DFS, Sắp xếp Topo và Cây khung nhỏ nhất (Kruskal, Prim)',
    category: 'DSA',
    rawText: `Đồ thị (Graph) là cấu trúc dữ liệu gồm tập đỉnh V và tập cạnh E, được ứng dụng rộng rãi trong mạng xã hội, bản đồ chỉ đường, quản lý phụ thuộc gói phần mềm và định tuyến mạng máy tính.

Duyệt theo chiều rộng (Breadth-First Search - BFS):
- Cấu trúc sử dụng: Hàng đợi (Queue - FIFO).
- Nguyên lý: Xuất phát từ đỉnh nguồn, thăm lần lượt tất cả các đỉnh kề ở khoảng cách 1 bước, sau đó đến khoảng cách 2 bước, cứ thế mở rộng theo từng lớp (level-by-level).
- Ứng dụng đặc trưng: Tìm đường đi ngắn nhất trên đồ thị KHÔNG trọng số (hoặc mọi cạnh đều có trọng số bằng 1), kiểm tra đồ thị hai phía (Bipartite Graph), lan truyền sóng (Flood Fill). Độ phức tạp thời gian: O(V + E).

Duyệt theo chiều sâu (Depth-First Search - DFS):
- Cấu trúc sử dụng: Ngăn xếp (Stack - LIFO) hoặc Đệ quy.
- Nguyên lý: Đi sâu tối đa theo một nhánh trước khi quay lui (Backtracking) để khám phá các nhánh khác.
- Ứng dụng đặc trưng: Phát hiện chu trình trong đồ thị có hướng và vô hướng, tìm thành phần liên thông (Connected Components), thành phần liên thông mạnh (Tarjan/Kosaraju), giải bài toán mê cung và sắp xếp Topo. Độ phức tạp thời gian: O(V + E).

Sắp xếp Topo (Topological Sort):
- Chỉ áp dụng cho đồ thị có hướng không chu trình (DAG - Directed Acyclic Graph).
- Tạo ra một thứ tự tuyến tính của các đỉnh sao cho với mọi cạnh có hướng u -> v, đỉnh u luôn đứng trước đỉnh v.
- Ứng dụng: Xác định thứ tự biên dịch các module, thứ tự hoàn thành các môn học tiên quyết (như lộ trình học tập trong StudyHub), lập lịch tác vụ (Task Scheduling) trong CI/CD. Hai cách triển khai phổ biến: thuật toán Kahn (dùng bậc vào và Queue) hoặc DFS kết hợp Stack đảo ngược.

Cây khung nhỏ nhất (Minimum Spanning Tree - MST):
- Tìm tập cạnh kết nối toàn bộ V đỉnh của đồ thị vô hướng liên thông có trọng số sao cho không tạo chu trình và tổng trọng số là nhỏ nhất (đúng V - 1 cạnh).
- Thuật toán Kruskal: Sắp xếp tất cả các cạnh theo trọng số tăng dần, lần lượt chọn cạnh nhỏ nhất nếu nó không tạo chu trình (kiểm tra cực nhanh bằng cấu trúc Disjoint Set Union - DSU / Union-Find). Độ phức tạp O(E log E), rất tốt cho đồ thị thưa (Sparse Graph).
- Thuật toán Prim: Bắt đầu từ một đỉnh tùy ý và mở rộng cây từng bước bằng cách chọn cạnh nhỏ nhất nối đỉnh trong cây với đỉnh ngoài cây (sử dụng Min-Heap). Độ phức tạp O((V + E) log V), phù hợp với đồ thị dày (Dense Graph).`,
  },
  {
    documentTitle: 'Bốn tính chất Lập trình Hướng đối tượng (OOP) và Nguyên lý Thiết kế SOLID',
    category: 'OOP',
    rawText: `Lập trình Hướng đối tượng (Object-Oriented Programming - OOP) là mô hình lập trình tổ chức phần mềm xoay quanh các đối tượng (Objects) kết hợp cả dữ liệu (thuộc tính) lẫn hành vi (phương thức), giúp mã nguồn dễ bảo trì, tái sử dụng và mở rộng.

Bốn tính chất cốt lõi của OOP:
1. Đóng gói (Encapsulation): Ẩn giấu trạng thái nội bộ bên trong lớp và chỉ cho phép tương tác qua các phương thức công khai (public getter/setter hoặc domain methods) bằng phạm vi truy cập (private, protected, public). Giúp bảo vệ tính toàn vẹn dữ liệu và dễ thay đổi cài đặt bên trong mà không ảnh hưởng bên ngoài.
2. Kế thừa (Inheritance): Cho phép lớp con (Subclass) tái sử dụng thuộc tính và phương thức từ lớp cha (Superclass) theo quan hệ "is-a" (ví dụ: Giảng viên và Học viên đều kế thừa từ Người dùng). Nên ưu tiên Composition ("has-a") thay vì kế thừa sâu quá nhiều tầng để tránh ràng buộc cứng.
3. Đa hình (Polymorphism): Cho phép cùng một giao diện hoặc tên phương thức thể hiện các hành vi khác nhau tùy thuộc vào kiểu đối tượng thực tế lúc chạy (Runtime Polymorphism qua ghi đè Method Overriding) hoặc lúc biên dịch (Compile-time Polymorphism qua nạp chồng Method Overloading).
4. Trừu tượng hóa (Abstraction): Tập trung vào bản chất và hành vi cốt lõi của đối tượng ("làm gì") thay vì chi tiết triển khai ("làm như thế nào"), được hiện thực bằng Abstract Class và Interface.

Năm nguyên lý thiết kế SOLID của Robert C. Martin:
1. S - Single Responsibility Principle (Đơn trách nhiệm): Mỗi lớp hoặc module chỉ nên có duy nhất một lý do để thay đổi (chỉ đảm nhận một nhiệm vụ nghiệp vụ rõ ràng). Ví dụ: tách riêng OrderService, PaymentService và EmailNotifier thay vì nhồi hết vào một lớp.
2. O - Open/Closed Principle (Đóng/Mở): Thực thể phần mềm nên MỞ cho việc mở rộng (thêm tính năng mới) nhưng ĐÓNG cho việc sửa đổi mã nguồn cũ đang chạy ổn định (ví dụ: dùng interface PaymentGateway để thêm SePay, MoMo, VNPay mà không phải sửa lõi xử lý đơn hàng).
3. L - Liskov Substitution Principle (Thay thế Liskov): Đối tượng của lớp con phải có thể thay thế hoàn toàn cho đối tượng lớp cha mà không làm sai lệch tính đúng đắn của chương trình (tránh lớp con ném ngoại lệ UnsupportedOperationException cho phương thức của lớp cha).
4. I - Interface Segregation Principle (Phân tách giao diện): Không nên ép một lớp phải triển khai các phương thức mà nó không sử dụng. Nên chia nhỏ một interface khổng lồ thành nhiều interface chuyên biệt nhỏ hơn.
5. D - Dependency Inversion Principle (Đảo ngược phụ thuộc): Các module cấp cao không nên phụ thuộc trực tiếp vào module cấp thấp; cả hai đều phải phụ thuộc vào sự trừu tượng (interface/abstraction). Đây là nền tảng của kỹ thuật Dependency Injection (DI) trong Spring Boot, NestJS và ASP.NET Core.`,
  },
  {
    documentTitle: 'Các Mẫu Thiết kế (Design Patterns) kinh điển: Singleton, Factory, Strategy, Observer, Repository',
    category: 'OOP',
    rawText: `Design Patterns (Mẫu thiết kế) là các giải pháp tổng quát, đã được kiểm chứng qua thực tiễn cho những bài toán thiết kế phần mềm lặp đi lặp lại. Bộ sách Gang of Four (GoF) chia thành 3 nhóm lớn: Khởi tạo (Creational), Cấu trúc (Structural) và Hành vi (Behavioral).

1. Nhóm Khởi tạo (Creational Patterns):
- Singleton Pattern: Đảm bảo một lớp chỉ có DUY NHẤT một thể hiện (instance) trong toàn bộ ứng dụng và cung cấp một điểm truy cập toàn cục. Ứng dụng thực tế: Connection Pool kết nối MongoDB/PostgreSQL, đối tượng Logger, cấu hình hệ thống (Config Manager). Lưu ý: cần cẩn trọng về an toàn đa luồng (thread-safe double-checked locking) và khó viết unit test nếu lạm dụng như biến toàn cục.
- Factory Method & Abstract Factory: Tách biệt logic khởi tạo đối tượng ra khỏi mã nguồn sử dụng nó. Thay vì gọi trực tiếp new MoMoPayment() hay new SepayPayment(), client gọi PaymentFactory.create(method), tuân thủ nguyên lý Open/Closed và giảm sự phụ thuộc cứng.

2. Nhóm Hành vi (Behavioral Patterns):
- Strategy Pattern: Định nghĩa một họ các thuật toán, đóng gói từng thuật toán thành các lớp riêng biệt cùng tuân theo một interface và cho phép hoán đổi linh hoạt ngay tại thời điểm chạy (runtime). Ví dụ: hệ thống tính giảm giá theo phần trăm, giảm cố định hoặc đổi bằng điểm xu; hoặc chọn chiến lược xác thực JWT/OAuth2.
- Observer Pattern (Publish-Subscribe): Thiết lập mối quan hệ một-nhiều giữa chủ thể (Subject) và các đối tượng quan sát (Observers). Khi trạng thái của Subject thay đổi, tất cả Observers tự động nhận thông báo. Đây là nền tảng của EventEmitter trong Node.js, Socket.IO real-time notifications, React state/store và hệ thống Message Queue (Kafka, RabbitMQ).

3. Nhóm Kiến trúc & Dữ liệu (Enterprise Patterns):
- Repository Pattern: Đóng vai trò lớp trung gian giữa tầng nghiệp vụ (Service) và tầng truy cập cơ sở dữ liệu (ORM/ODM). Giúp che giấu chi tiết truy vấn SQL/MongoDB, dễ dàng thay đổi nguồn dữ liệu và thuận tiện viết mock repository khi kiểm thử đơn vị.
- Adapter & Decorator Pattern: Adapter giúp chuyển đổi giao diện không tương thích của thư viện bên thứ ba sang giao diện nội bộ của dự án; Decorator cho phép gắn thêm hành vi mới (như logging, caching, phân quyền) vào đối tượng một cách linh hoạt mà không cần sửa đổi lớp gốc.

Lưu ý áp dụng Best Practices: Không cố nhồi nhét Design Pattern khi bài toán còn đơn giản (tránh Over-engineering / YAGNI). Chỉ áp dụng pattern khi thực sự có nhu cầu thay đổi, mở rộng hoặc giảm độ phức tạp rõ rệt.`,
  },
  {
    documentTitle: 'Quản lý Bộ nhớ JVM, Garbage Collection và Đa luồng trong Java & Spring Boot',
    category: 'Backend',
    rawText: `Trong hệ sinh thái Java và Spring Boot, việc hiểu rõ kiến trúc bộ nhớ JVM (Java Virtual Machine) và cơ chế xử lý đa luồng là nền tảng để xây dựng dịch vụ backend hiệu năng cao, ổn định và không bị rò rỉ bộ nhớ (Memory Leak).

Cấu trúc vùng nhớ Runtime Data Areas của JVM:
- Heap Memory: Vùng nhớ dùng chung cho tất cả các luồng, nơi lưu trữ mọi đối tượng (Objects) và mảng được cấp phát bằng từ khóa new. Heap được chia theo thế hệ (Generational): Young Generation (gồm Eden, Survivor S0, S1) cho các đối tượng ngắn hạn và Old Generation (Tenured) cho các đối tượng sống lâu.
- Stack Memory: Mỗi luồng (Thread) có một Stack riêng biệt, lưu trữ các Stack Frames cho mỗi lời gọi hàm, bao gồm biến cục bộ kiểu nguyên thủy (int, boolean, double), tham chiếu tới object trên Heap và địa chỉ trả về. Stack hoạt động theo cơ chế LIFO rất nhanh nhưng giới hạn kích thước (lỗi StackOverflowError khi đệ quy vô hạn).
- Metaspace: Nằm ngoài Heap (native memory từ Java 8+), lưu trữ metadata của các Class, phương thức và bytecode đã nạp.

Cơ chế thu gom rác (Garbage Collection - GC):
- JVM tự động giải phóng các đối tượng không còn được tham chiếu từ GC Roots (biến local trên stack, biến static, thread đang chạy).
- Minor GC dọn dẹp Young Generation diễn ra nhanh và thường xuyên; Major/Full GC dọn cả Old Generation có thể gây tạm dừng ứng dụng (Stop-The-World pause).
- Các bộ GC phổ biến hiện đại: G1 GC (mặc định từ Java 9+, cân bằng độ trễ và throughput), ZGC và Shenandoah (độ trễ cực thấp dưới 1ms cho Heap hàng chục GB).

Đa luồng và Đồng bộ hóa (Concurrency):
- Race Condition xảy ra khi nhiều luồng cùng đọc và ghi một tài nguyên chung không đồng bộ. Khắc phục bằng synchronized, ReentrantLock, các lớp Atomic (AtomicInteger) hoặc ConcurrentHashMap.
- Từ khóa volatile đảm bảo tính hiển thị (Visibility) của biến giữa các luồng (đọc/ghi thẳng RAM thay vì cache CPU) nhưng KHÔNG đảm bảo tính nguyên tử cho thao tác tăng biến count++.
- ExecutorService (Thread Pool) được dùng thay vì tạo new Thread() tràn lan để kiểm soát tài nguyên CPU và bộ nhớ.

Kiến trúc phân tầng trong Spring Boot:
- Controller (@RestController): Nhận HTTP request, validate DTO (@Valid) và trả ResponseEntity.
- Service (@Service): Chứa toàn bộ logic nghiệp vụ và quản lý giao dịch (@Transactional).
- Repository (@Repository / Spring Data JPA): Tương tác CSDL qua Hibernate/JPA.
- IoC Container & Dependency Injection: Tự động quản lý vòng đời các Bean (mặc định scope Singleton) và tiêm phụ thuộc qua Constructor Injection.`,
  },
  {
    documentTitle: 'Lập trình Python hiện đại: Generator, Decorator, Asyncio và Cấu trúc Dữ liệu Cốt lõi',
    category: 'Python',
    rawText: `Python là ngôn ngữ bậc cao phổ biến hàng đầu cho Backend (Django, FastAPI), Khoa học Dữ liệu, AI/Machine Learning và Tự động hóa nhờ cú pháp súc tích và hệ sinh thái thư viện phong phú.

Các cấu trúc dữ liệu built-in và độ phức tạp:
- list (mảng động): Truy cập theo chỉ số O(1), thêm cuối append() O(1) trung bình, chèn/xóa giữa O(N).
- dict và set (bảng băm - Hash Table): Tìm kiếm, thêm và xóa khóa trung bình O(1), yêu cầu khóa phải hashable (bất biến như str, int, tuple). Từ Python 3.7+, dict bảo toàn thứ tự chèn.
- tuple (bộ giá trị bất biến): Chiếm ít bộ nhớ hơn list, an toàn khi làm khóa cho dict hoặc trả về nhiều giá trị từ hàm.
- collections.deque: Hàng đợi hai đầu cho phép append/pop ở cả hai đầu với độ phức tạp O(1), tốt hơn list.pop(0) vốn tốn O(N).

Cơ chế nâng cao quan trọng trong Python:
- Generator & yield: Thay vì tạo và lưu toàn bộ hàng triệu phần tử trong RAM như list, hàm Generator sinh từng giá trị một theo yêu cầu (Lazy Evaluation), giúp tiết kiệm bộ nhớ vượt trội khi đọc file log lớn hoặc xử lý luồng dữ liệu AI.
- Decorator (@decorator): Là một Higher-Order Function bọc quanh hàm khác để bổ sung tính năng (đo thời gian thực thi, ghi log, kiểm tra quyền, caching với @lru_cache) mà không sửa mã nguồn gốc của hàm.
- Context Manager (with ... as ...): Quản lý tài nguyên tự động (__enter__ / __exit__) như mở file, kết nối DB hoặc khóa luồng, đảm bảo giải phóng tài nguyên ngay cả khi phát sinh ngoại lệ.
- List/Dict Comprehension: Cú pháp ngắn gọn, nhanh hơn vòng lặp for thông thường khi biến đổi hoặc lọc dữ liệu.

GIL (Global Interpreter Lock) và Đa luồng / Bất đồng bộ:
- CPython có khóa GIL chỉ cho phép 1 luồng thực thi Python bytecode tại một thời điểm trên một tiến trình. Do đó:
  + Tác vụ nặng về I/O (gọi API, đọc ghi DB, tải file): Dùng threading hoặc asyncio (async/await trên Event Loop) để đạt đồng thời rất cao.
  + Tác vụ nặng về CPU (huấn luyện mô hình, xử lý ảnh, tính toán ma trận): Dùng multiprocessing (nhiều tiến trình riêng biệt tận dụng đa nhân CPU) hoặc các thư viện viết bằng C/C++ giải phóng GIL như NumPy, PyTorch.`,
  },
  {
    documentTitle: 'Event Loop, Non-blocking I/O và Kiến trúc Máy chủ Node.js / Express',
    category: 'Web',
    rawText: `Node.js là môi trường thực thi JavaScript phía máy chủ được xây dựng trên engine V8 của Google và thư viện libuv. Điểm nổi bật của Node.js là mô hình đơn luồng hướng sự kiện (Single-threaded Event-driven) kết hợp Non-blocking I/O, giúp phục vụ hàng chục nghìn kết nối đồng thời với mức tiêu thụ RAM rất thấp.

Cơ chế hoạt động của Event Loop trong Node.js:
Mặc dù mã JavaScript chạy trên một luồng chính (Call Stack), các tác vụ I/O tốn thời gian (đọc file, truy vấn MongoDB, gọi HTTP API, nén dữ liệu) được libuv ủy thác cho hệ điều hành (OS async I/O) hoặc Worker Thread Pool chạy ngầm. Khi tác vụ hoàn tất, callback sẽ được đưa vào hàng đợi để Event Loop thực thi tuần tự qua các pha (phases):
1. Timers: Thực thi callback của setTimeout và setInterval đã đến hạn.
2. Pending Callbacks: Thực thi callback lỗi hệ thống/TCP còn lại từ vòng lặp trước.
3. Poll: Chờ và xử lý các sự kiện I/O mới (mạng, file).
4. Check: Thực thi callback của setImmediate.
5. Close Callbacks: Dọn dẹp các kết nối đã đóng (như socket.on('close')).

Microtask Queue (Ưu tiên cao nhất):
Giữa mỗi bước chuyển pha, Node.js luôn xả sạch hai hàng đợi ưu tiên: process.nextTick() (chạy trước tiên) và Promise Microtasks (.then / .catch / await). Nếu lạm dụng process.nextTick đệ quy vô hạn sẽ làm đói Event Loop (I/O Starvation), khiến server ngừng phản hồi mọi request khác.

Điểm yếu của Node.js và cách khắc phục:
- Nếu đặt tác vụ tính toán CPU nặng (ví dụ: băm mật khẩu bcrypt đồng bộ, nén video, vòng lặp xử lý mảng khổng lồ) trực tiếp trên luồng chính sẽ chặn toàn bộ Event Loop (Block Event Loop). Giải pháp là dùng Worker Threads, tách microservice/queue xử lý nền (BullMQ) hoặc dùng hàm bất đồng bộ.

Kiến trúc Middleware và phân tầng chuẩn trong Express.js:
- Request đi qua chuỗi middleware theo thứ tự: CORS & Security Headers (Helmet) -> Rate Limiter -> Body Parser -> Logger -> Authentication (verifyToken) -> Authorization (checkRole/RBAC) -> Route Handler (Controller) -> Centralized Error Handler (4 tham số: err, req, res, next).
- Tách bạch rõ ràng: Route (định tuyến URL) -> Controller (nhận request, validate input, trả HTTP status JSON) -> Service (xử lý logic nghiệp vụ, gọi DB/AI/Email) -> Model (định nghĩa Schema Mongoose).`,
  },
  {
    documentTitle: 'Thiết kế RESTful API chuẩn công nghiệp, GraphQL và Giao tiếp Thời gian thực WebSocket / Socket.IO',
    category: 'Web',
    rawText: `Giao tiếp giữa Client và Server là xương sống của mọi ứng dụng web hiện đại. Ba mô hình phổ biến nhất hiện nay gồm RESTful API, GraphQL và WebSocket (Socket.IO).

Nguyên tắc thiết kế RESTful API chuẩn công nghiệp:
- Dùng danh từ số nhiều cho tài nguyên (resource) thay vì động từ: GET /api/courses, POST /api/courses, GET /api/courses/:id, PATCH /api/courses/:id, DELETE /api/courses/:id.
- Hiểu đúng HTTP Methods và tính lũy đẳng (Idempotency): GET (đọc, an toàn & idempotent), PUT/DELETE (idempotent — gọi nhiều lần cho cùng kết quả), PATCH (cập nhật một phần), POST (tạo mới — không idempotent).
- Trả đúng mã trạng thái HTTP: 200 OK, 201 Created, 204 No Content, 400 Bad Request (dữ liệu sai định dạng), 401 Unauthorized (chưa đăng nhập/token hết hạn), 403 Forbidden (không đủ quyền), 404 Not Found, 409 Conflict (trùng dữ liệu hoặc vi phạm ràng buộc nghiệp vụ như xóa khóa học đang thuộc lộ trình), 429 Too Many Requests, 500 Internal Server Error.
- Phân trang (Pagination), lọc (Filtering), sắp xếp (Sorting) và đánh phiên bản (/api/v1/...) giúp API mở rộng lâu dài. Thiết kế Rate Limiting và CORS an toàn cho môi trường Production.

So sánh RESTful API và GraphQL:
- REST đơn giản, dễ cache ở tầng HTTP/CDN, nhưng có thể gặp Over-fetching (trả thừa quá nhiều trường) hoặc Under-fetching (phải gọi nhiều API nối tiếp nhau).
- GraphQL dùng một endpoint duy nhất cho phép Client chỉ định chính xác các trường dữ liệu cần lấy, phù hợp cho giao diện phức tạp đa nền tảng; nhược điểm là phức tạp hơn khi caching, bảo mật chống truy vấn lồng sâu và xử lý bài toán N+1 query (cần DataLoader).

Giao tiếp thời gian thực với WebSocket & Socket.IO:
- Khác với HTTP truyền thống (Client hỏi thì Server mới trả lời rồi đóng kết nối), WebSocket nâng cấp kết nối HTTP (HTTP Upgrade Handshake) thành kênh TCP song công toàn phần (Full-Duplex) giữ mở liên tục với độ trễ rất thấp.
- Socket.IO xây dựng trên nền WebSocket bổ sung nhiều tính năng thực chiến: tự động kết nối lại (auto-reconnect), fallback về HTTP Long-Polling khi tường lửa chặn, hỗ trợ Rooms và Namespaces (rất tiện cho phòng chat khóa học, thông báo thanh toán thành công ngay khi SePay webhook đổ về, cập nhật trạng thái online/offline).`,
  },
  {
    documentTitle: 'Xác thực và Phân quyền hiện đại: JWT (Access/Refresh Token), OAuth 2.0 và Mô hình RBAC',
    category: 'Security',
    rawText: `Xác thực (Authentication - "Bạn là ai?") và Phân quyền (Authorization - "Bạn được phép làm gì?") là hai lớp bảo vệ trọng yếu nhất trong mọi nền tảng học trực tuyến có nhiều vai trò như Học viên, Giảng viên và Quản trị viên.

Cơ chế JSON Web Token (JWT):
Một JWT gồm 3 phần mã hóa Base64URL ngăn cách bởi dấu chấm: Header.Payload.Signature.
- Header: Loại token (JWT) và thuật toán ký (thường là HS256 hoặc RS256).
- Payload (Claims): Chứa thông tin định danh không nhạy cảm như sub/userId, role, iat (thời điểm phát hành), exp (thời điểm hết hạn). Lưu ý: Payload chỉ được mã hóa Base64 để ai cũng đọc được, tuyệt đối KHÔNG lưu mật khẩu hay thông tin thẻ ngân hàng trong JWT.
- Signature: Chữ ký mật mã tạo từ Header + Payload + Secret Key (hoặc Private Key). Đảm bảo token không bị giả mạo hoặc sửa đổi trên đường truyền.

Chiến lược Access Token & Refresh Token:
- Access Token: Thời hạn ngắn (ví dụ 15 phút – 1 ngày) dùng đính kèm trong header Authorization: Bearer <token> cho mỗi API request. Vì là Stateless nên server không cần truy vấn DB mỗi request.
- Refresh Token: Thời hạn dài hơn (ví dụ 7 ngày – 30 ngày), nên lưu trong Cookie HttpOnly + Secure + SameSite và có thể lưu hash/trạng thái thu hồi trong DB để hỗ trợ đăng xuất từ xa (revoke token) hoặc Refresh Token Rotation.

Giao thức OAuth 2.0 và Đăng nhập Google (SSO):
- Cho phép người dùng đăng nhập qua bên thứ ba (Google, GitHub) mà không cần cung cấp mật khẩu cho ứng dụng.
- Luồng Authorization Code Flow: Trình duyệt chuyển hướng đến Google kèm redirect_uri đã khai báo trước -> Người dùng đồng ý -> Google trả về authorization code ngắn hạn -> Backend đổi code lấy access_token/id_token từ Google bằng Client Secret -> Backend kiểm tra email, tạo/tìm tài khoản và cấp JWT nội bộ của hệ thống. Cần cấu hình chính xác Authorized JavaScript Origins và Redirect URIs trên Google Cloud Console để tránh lỗi redirect_uri_mismatch.

Mô hình phân quyền RBAC (Role-Based Access Control):
- Quyền hạn không gán trực tiếp cứng nhắc vào từng người dùng mà gán vào Vai trò (admin, teacher, student) theo từng Tài nguyên (resources) và mức độ thao tác (none, view, add, edit, delete).
- Mở rộng thêm User Permission Override cho phép cấp thêm hoặc thu hồi riêng một vài quyền cho một tài khoản cụ thể mà không ảnh hưởng toàn bộ vai trò. Kết hợp Permission Audit Log để truy vết ai đã thay đổi quyền gì và vào lúc nào.`,
  },
  {
    documentTitle: 'MongoDB và NoSQL: Mô hình hóa Dữ liệu (Embedding vs Referencing), Aggregation Pipeline và Sharding',
    category: 'Database',
    rawText: `MongoDB là cơ sở dữ liệu NoSQL hướng tài liệu (Document-oriented Database) lưu trữ dữ liệu dưới dạng BSON (Binary JSON), nổi bật với khả năng thiết kế schema linh hoạt, hỗ trợ cấu trúc lồng nhau tự nhiên và mở rộng theo chiều ngang (Horizontal Scaling) dễ dàng.

Thiết kế Schema trong MongoDB — Embedding vs Referencing:
- Embedding (Nhúng trực tiếp): Lồng mảng/object con trực tiếp vào document cha (ví dụ: danh sách bài giảng sections/lectures hoặc enrolledStudents nằm trong document Course). Ưu điểm: Đọc toàn bộ thông tin chỉ bằng 1 truy vấn duy nhất (hiệu năng đọc cao, không cần $lookup), đảm bảo tính nguyên tử trong phạm vi 1 document. Nhược điểm: Dễ chạm giới hạn kích thước 16MB/document nếu mảng con tăng vô hạn (Unbounded Array).
- Referencing (Tham chiếu bằng ObjectId): Lưu _id của document ở collection khác (ví dụ: StudentTransaction lưu studentId và courseId). Ưu điểm: Tránh trùng lặp dữ liệu, không bị giới hạn 16MB, phù hợp với quan hệ nhiều-nhiều lớn hoặc dữ liệu cập nhật độc lập thường xuyên. Nhược điểm: Cần truy vấn thêm hoặc dùng $lookup (tương tự JOIN trong SQL).

MongoDB Aggregation Pipeline:
Xử lý phân tích dữ liệu trực tiếp trong engine C++ của database theo mô hình đường ống gồm nhiều giai đoạn (stages) nối tiếp nhau:
- $match: Lọc bản ghi sớm nhất có thể để tận dụng Index và giảm lượng dữ liệu truyền qua các stage sau.
- $group: Gom nhóm theo khóa (_id) và tính toán tổng hợp ($sum, $avg, $min, $max, $count, $addToSet).
- $lookup: Thực hiện Left Outer Join với một collection khác (lưu ý phải dùng đúng tên collection thật trong MongoDB).
- $unwind: Tách từng phần tử trong mảng thành một document riêng để thống kê chi tiết.
- $project / $addFields: Định hình lại các trường đầu ra hoặc tính thêm trường dẫn xuất.
- $sort / $skip / $limit: Sắp xếp và phân trang kết quả. Lưu ý luôn thực hiện $group TRƯỚC $limit để tránh làm sai lệch số liệu tổng.

Replica Set, Sharding và Lưu ý khi dùng MongoDB:
- Replica Set: Cụm gồm 1 Primary (nhận ghi & đọc) và nhiều Secondary (sao chép dữ liệu, tự động bầu chọn Primary mới khi xảy ra sự cố — High Availability).
- Sharding: Phân mảnh dữ liệu lớn ra nhiều máy chủ dựa trên Shard Key để mở rộng không giới hạn.
- Kiểu dữ liệu: MongoDB không có kiểu VARCHAR như SQL mà dùng kiểu String (UTF-8 linh hoạt độ dài), Number (Int32/Int64/Double/Decimal128), Boolean, Date, Array, Embedded Document và ObjectId (12 byte định danh duy nhất).`,
  },
  {
    documentTitle: 'Redis, Chiến lược Caching (Cache-Aside, Write-Through) và Định lý CAP trong Hệ thống Phân tán',
    category: 'Database',
    rawText: `Redis (Remote Dictionary Server) là cơ sở dữ liệu Key-Value lưu trữ trực tiếp trong bộ nhớ RAM (In-Memory), cho tốc độ đọc/ghi đạt hàng trăm nghìn thao tác mỗi giây với độ trễ dưới 1 mili-giây.

Các cấu trúc dữ liệu phong phú của Redis và ứng dụng:
- String: Cache JSON phản hồi API, đếm lượt xem, lưu OTP/Session có thời gian sống (TTL - Time To Live).
- Hash: Lưu thuộc tính của một object (như hồ sơ người dùng, giỏ hàng).
- List / Stream: Triển khai hàng đợi tác vụ (Job Queue) và luồng sự kiện thời gian thực.
- Set / Sorted Set (ZSET): Đếm người dùng duy nhất, xây dựng bảng xếp hạng (Leaderboard) theo điểm số với độ phức tạp O(log N).

Các chiến lược Caching phổ biến:
1. Cache-Aside (Lazy Loading - phổ biến nhất): Ứng dụng đọc từ Redis trước; nếu có (Cache Hit) thì trả về ngay; nếu không có (Cache Miss) thì truy vấn DB, lưu vào Redis kèm TTL rồi mới trả cho người dùng. Khi cập nhật DB, xóa key tương ứng trong cache (Cache Invalidation).
2. Write-Through: Mọi thao tác ghi đều đi đồng thời qua cả Cache và Database trước khi báo thành công. Đảm bảo dữ liệu cache luôn tươi mới nhưng tăng độ trễ khi ghi.
3. Write-Behind (Write-Back): Ghi nhanh vào Cache trước, sau đó gom lô ghi bất đồng bộ xuống DB. Rất nhanh nhưng có rủi ro mất dữ liệu nếu máy chủ cache sập trước khi đồng bộ.

Ba sự cố kinh điển của Cache và cách phòng tránh:
- Cache Penetration (Truy vấn xuyên thủng): Kẻ tấn công liên tục hỏi ID không tồn tại khiến request nào cũng chui xuống DB. Khắc phục bằng cách cache cả kết quả rỗng (TTL ngắn) hoặc dùng Bloom Filter.
- Cache Breakdown (Hồng thủy 1 key hot): Một key cực hot vừa hết hạn đúng lúc có hàng nghìn request đồng thời. Khắc phục bằng Distributed Lock (Mutex) hoặc không đặt hết hạn cho dữ liệu lõi.
- Cache Avalanche (Tuyết lở): Quá nhiều key hết hạn cùng một thời điểm làm sập DB. Khắc phục bằng cách cộng thêm khoảng ngẫu nhiên (Jitter) vào TTL của từng key.

Định lý CAP trong Hệ thống Phân tán:
Một hệ thống dữ liệu phân tán chỉ có thể đảm bảo tối đa 2 trong 3 tính chất cùng lúc khi xảy ra phân vùng mạng (Network Partition - P):
- Consistency (Nhất quán): Mọi nút luôn trả về dữ liệu mới nhất giống nhau.
- Availability (Sẵn sàng): Mọi request đến các nút còn sống đều nhận được phản hồi (dù có thể chưa mới nhất).
- Partition Tolerance (Chịu lỗi phân vùng): Hệ thống vẫn vận hành khi đứt kết nối mạng giữa các cụm máy chủ. Vì sự cố mạng luôn có thể xảy ra trong thực tế, hệ thống phải chọn CP (ưu tiên nhất quán như MongoDB mặc định, HBase) hoặc AP (ưu tiên sẵn sàng như Cassandra, DynamoDB).`,
  },
  {
    documentTitle: 'Git và GitHub Workflow chuyên nghiệp: Branching, Merge vs Rebase, Pull Request và GitFlow',
    category: 'Git',
    rawText: `Git là hệ thống quản lý phiên bản phân tán (Distributed Version Control System - DVCS) giúp đội ngũ lập trình viên theo dõi lịch sử thay đổi mã nguồn, làm việc song song an toàn và dễ dàng khôi phục khi có lỗi.

Ba vùng làm việc cốt lõi trong Git:
- Working Directory: Thư mục mã nguồn thực tế bạn đang chỉnh sửa.
- Staging Area (Index): Khu vực chuẩn bị các thay đổi sẽ được đóng gói vào commit kế tiếp (git add).
- Local Repository (.git): Nơi lưu trữ toàn bộ lịch sử commit cục bộ (git commit), có thể đồng bộ lên Remote Repository (GitHub/GitLab) qua git push và git pull.

So sánh git merge và git rebase:
- git merge: Giữ nguyên toàn bộ lịch sử phân nhánh thực tế và tạo thêm một commit hợp nhất (Merge Commit). An toàn cho các nhánh dùng chung (main, develop) vì không viết lại lịch sử commit.
- git rebase: Di chuyển chuỗi commit của nhánh tính năng lên đỉnh mới nhất của nhánh gốc để tạo lịch sử thẳng hàng (linear history), sạch và dễ đọc. Quy tắc vàng của Rebase: TUYỆT ĐỐI KHÔNG rebase các nhánh đã được chia sẻ chung với người khác vì sẽ làm sai lệch mã băm commit (force push gây xung đột cho cả nhóm).

Các chiến lược quản lý nhánh phổ biến:
- GitFlow: Phù hợp với dự án phát hành theo phiên bản định kỳ (v1.0, v2.0). Gồm các nhánh main (production), develop (tích hợp), feature/*, release/* và hotfix/*.
- GitHub Flow: Tinh gọn hơn, phù hợp với Web/SaaS triển khai liên tục (Continuous Deployment như Vercel/Render). Chỉ giữ nhánh main luôn sẵn sàng chạy thật; mọi tính năng hoặc bản vá đều tạo nhánh ngắn hạn từ main, mở Pull Request (PR), qua kiểm tra tự động (CI) & Code Review rồi merge vào main.

Quy tắc viết commit và xử lý sự cố an toàn:
- Conventional Commits: đặt tiền tố rõ ràng như feat:, fix:, refactor:, docs:, test:, chore: giúp dễ tạo changelog và rà soát lịch sử.
- Xử lý undo an toàn: Dùng git revert <hash> trên nhánh chung (tạo commit đảo ngược mới, không xóa lịch sử). Chỉ dùng git reset --hard cục bộ khi chắc chắn muốn bỏ thay đổi chưa push.
- File .gitignore: Bắt buộc loại trừ node_modules/, .env (chứa mật khẩu/API key bí mật), dist/, build/ khỏi repository để tránh lộ thông tin nhạy cảm.`,
  },
  {
    documentTitle: 'Docker, Containerization và Điều phối Hệ thống với Kubernetes (Pod, Service, Deployment)',
    category: 'DevOps',
    rawText: `Docker giải quyết triệt để vấn đề kinh điển "trên máy em chạy được nhưng lên server lại lỗi" bằng công nghệ đóng gói ứng dụng cùng toàn bộ thư viện và môi trường thực thi vào một Container độc lập, nhẹ và nhất quán trên mọi máy chủ.

So sánh Container (Docker) và Máy ảo (Virtual Machine - VM):
- Máy ảo (VM): Chạy trên Hypervisor và mỗi VM phải mang cả một hệ điều hành khách (Guest OS) đầy đủ, tốn hàng GB RAM và mất nhiều giây/phút để khởi động.
- Container: Chia sẻ chung nhân (Kernel) của hệ điều hành máy chủ (Host OS) và cô lập tài nguyên nhờ Linux Namespaces và Cgroups. Nhờ đó kích thước image nhỏ gọn, khởi động trong tích tắc (vài trăm mili-giây) và mật độ triển khai cao hơn gấp nhiều lần.

Các khái niệm Docker cốt lõi:
- Dockerfile: Bản thiết kế dạng mã lệnh định nghĩa các bước xây dựng image (FROM, WORKDIR, COPY, RUN, ENV, EXPOSE, CMD). Nên áp dụng Multi-stage Build để tách giai đoạn biên dịch khỏi image chạy thật, giúp image nhẹ và bảo mật hơn.
- Docker Image: Bản mẫu chỉ đọc (Read-only) gồm nhiều lớp (layers) được cache giúp build nhanh.
- Docker Container: Thể hiện đang chạy của một Image.
- Volume & Bind Mount: Giúp lưu trữ bền vững dữ liệu (như database) không bị mất khi container bị xóa hoặc khởi động lại.
- Docker Compose: Công cụ khai báo và khởi chạy đồng thời nhiều container (Frontend, Backend, Database, Redis) chỉ bằng một file docker-compose.yml.

Điều phối Container quy mô lớn với Kubernetes (K8s):
Khi hệ thống có hàng chục đến hàng nghìn container trên nhiều máy chủ, Kubernetes tự động hóa việc triển khai, tự phục hồi (Self-healing), cân bằng tải và mở rộng (Auto-scaling):
- Pod: Đơn vị nhỏ nhất trong K8s, chứa một hoặc nhiều container chia sẻ chung mạng và ổ đĩa tạm.
- Deployment: Quản lý số lượng bản sao (Replicas) của Pod, hỗ trợ cập nhật không gián đoạn (Rolling Update) và quay lui nhanh (Rollback) khi bản mới lỗi.
- Service: Cung cấp địa chỉ IP/DNS ổn định và cân bằng tải nội bộ (ClusterIP) hoặc công khai (LoadBalancer / Ingress) tới tập các Pod động bên dưới.
- ConfigMap & Secret: Tách biệt cấu hình môi trường và thông tin mật (API key, DB password) ra khỏi container image.`,
  },
  {
    documentTitle: 'CI/CD Pipeline với GitHub Actions và Kiến trúc Microservices vs Monolith',
    category: 'DevOps',
    rawText: `CI/CD (Continuous Integration / Continuous Delivery & Deployment) là chuỗi quy trình tự động hóa giúp đội ngũ phát triển tích hợp mã nguồn thường xuyên, phát hiện lỗi sớm và đưa phần mềm lên môi trường Production nhanh chóng, tin cậy.

Các giai đoạn chuẩn trong một CI/CD Pipeline (ví dụ với GitHub Actions):
1. Trigger: Tự động kích hoạt khi có sự kiện push hoặc mở Pull Request vào nhánh main/develop.
2. Build & Lint: Cài đặt thư viện (npm ci), kiểm tra cú pháp, quy tắc code (ESLint) và biên dịch TypeScript (tsc --noEmit).
3. Automated Testing: Chạy toàn bộ Unit Tests, Integration Tests và đo độ bao phủ mã nguồn (Code Coverage). Nếu bất kỳ bài test nào trượt, pipeline dừng ngay và chặn merge PR.
4. Security Scan: Quét lỗ hổng phụ thuộc (npm audit) và kiểm tra rò rỉ khóa bí mật trong mã nguồn.
5. Deploy: Tự động đóng gói Docker image hoặc kích hoạt nền tảng hosting (Vercel cho Frontend, Render cho Backend) triển khai bản mới kèm kiểm tra Health Check (/health).

So sánh Kiến trúc Monolith (Nguyên khối) và Microservices (Vi dịch vụ):
- Monolith / Modular Monolith: Toàn bộ giao diện, nghiệp vụ và API nằm trong một ứng dụng và triển khai chung. Ưu điểm: dễ phát triển, dễ debug, dễ quản lý transaction nhất quán, chi phí hạ tầng thấp — cực kỳ lý tưởng cho nhóm nhỏ, startup hoặc dự án giai đoạn đầu. Nhược điểm: khó mở rộng độc lập từng chức năng khi quy mô rất lớn.
- Microservices: Tách hệ thống thành nhiều dịch vụ nhỏ độc lập theo miền nghiệp vụ (User Service, Course Service, Payment Service, AI Analytics Service), mỗi dịch vụ có thể có CSDL riêng (Database per Service). Ưu điểm: mở rộng linh hoạt từng service nóng, triển khai độc lập, cô lập sự cố tốt. Nhược điểm: độ phức tạp vận hành rất cao (Service Discovery, API Gateway, Distributed Tracing, độ trễ mạng, tính nhất quán sau cùng Eventual Consistency qua Kafka/RabbitMQ).

Lời khuyên kiến trúc (Best Practice): Bắt đầu với Modular Monolith sạch sẽ (tách rõ module theo domain như controllers, services, models) để đi nhanh và ổn định; chỉ tách thành Microservice khi có ranh giới nghiệp vụ rõ ràng và nút thắt hiệu năng/đội ngũ thực sự cần thiết.`,
  },
  {
    documentTitle: 'Kiểm thử Phần mềm Toàn diện: Unit Test, Integration Test, E2E, TDD và Kim tự tháp Kiểm thử',
    category: 'Testing',
    rawText: `Kiểm thử phần mềm (Software Testing) là quy trình đánh giá nhằm đảm bảo hệ thống hoạt động đúng yêu cầu nghiệp vụ, phát hiện sớm lỗi (bugs) trước khi đến tay người dùng và tự tin refactor mã nguồn mà không làm hỏng tính năng cũ (Regression).

Kim tự tháp Kiểm thử (Testing Pyramid):
1. Unit Test (Đáy tháp — số lượng nhiều nhất, chạy nhanh nhất): Kiểm tra từng hàm, lớp hoặc module nhỏ một cách cô lập bằng cách giả lập (Mock/Stub) các phụ thuộc bên ngoài như DB hay API. Ví dụ: kiểm thử hàm validateAndSanitizePipeline của QueryGuard hoặc hàm tính tăng trưởng doanh thu trong Cross-Checker.
2. Integration Test (Tầng giữa): Kiểm tra sự phối hợp thực tế giữa nhiều thành phần (ví dụ: API Express kết hợp MongoDB test database, middleware xác thực JWT và dịch vụ thanh toán).
3. End-to-End Test / E2E (Đỉnh tháp — số lượng ít nhưng giá trị cao): Mô phỏng chính xác thao tác của người dùng thật trên trình duyệt (bằng Playwright hoặc Cypress) cho các luồng quan trọng nhất: đăng nhập, mua khóa học, làm bài thi, xem báo cáo AI.

Phân biệt Kiểm thử Hộp đen và Hộp trắng:
- Black-box Testing (Hộp đen): Kiểm thử dựa trên đặc tả đầu vào / đầu ra mà không cần xem mã nguồn bên trong. Kỹ thuật tiêu biểu: Phân hoạch tương đương (Equivalence Partitioning), Phân tích giá trị biên (Boundary Value Analysis — ví dụ điểm thi 0, 4.9, 5.0, 10, 10.1), Bảng quyết định.
- White-box Testing (Hộp trắng): Dựa trên cấu trúc mã nguồn bên trong để phủ hết các câu lệnh (Statement Coverage), nhánh rẽ (Branch Coverage) và đường đi (Path Coverage).

Quy trình TDD (Test-Driven Development — Red - Green - Refactor):
- Red: Viết một bài kiểm thử tự động thất bại trước khi viết code chức năng.
- Green: Viết đoạn code tối thiểu đủ để bài kiểm thử đó vượt qua.
- Refactor: Tối ưu cấu trúc mã nguồn cho sạch đẹp trong khi vẫn đảm bảo toàn bộ kiểm thử chạy xanh.

Các công cụ phổ biến: Jest / Vitest (Unit & Integration JS/TS), Supertest (test HTTP API Node.js), Pytest (Python), JUnit & Mockito (Java), Playwright / Cypress (E2E Web) và k6 / JMeter (Performance & Load Testing).`,
  },
  {
    documentTitle: 'Phân tích và Thiết kế Hệ thống: Biểu đồ UML (Use Case, Class, Sequence, ERD) và Clean Architecture',
    category: 'SystemDesign',
    rawText: `Phân tích và thiết kế hệ thống giúp chuyển hóa bài toán nghiệp vụ đời thực thành bản thiết kế kỹ thuật rõ ràng, nhất quán trước khi triển khai mã nguồn, đồng thời là tài liệu chuẩn mực khi trình bày trước hội đồng hoặc bàn giao cho đội ngũ.

Các biểu đồ mô hình hóa cốt lõi:
1. Biểu đồ Use Case: Mô tả phạm vi chức năng của hệ thống dưới góc nhìn người dùng (Actors như Học viên, Giảng viên, Quản trị viên, Cổng thanh toán SePay). Làm rõ các quan hệ <<include>> (bắt buộc thực hiện cùng) và <<extend>> (mở rộng có điều kiện).
2. Biểu đồ Tuần tự (Sequence Diagram): Thể hiện thứ tự trao đổi thông điệp theo thời gian giữa các thành phần (Frontend -> API Controller -> Service -> Multi-Agent -> MongoDB). Cực kỳ hiệu quả để mô tả các luồng phức tạp như thanh toán Webhook, xác thực OAuth2 hoặc điều phối Supervisor Agent.
3. Biểu đồ Lớp (Class Diagram) & Mô hình ERD (Entity-Relationship Diagram): Class Diagram mô tả thuộc tính, phương thức và quan hệ OOP. ERD mô tả cấu trúc thực thể và bản số quan hệ (1-1, 1-N, N-N) trong CSDL. Lưu ý với MongoDB: các quan hệ N-N hoặc 1-N nhỏ có thể biểu diễn dưới dạng bảng/thực thể logic (ví dụ Enrollment) ở mức thiết kế khái niệm và chú thích rõ đã nhúng (embedded) vào mảng enrolledStudents[] ở mức cài đặt vật lý để tối ưu hiệu năng đọc.

Sơ đồ Phân rã Chức năng (Functional Decomposition Diagram):
Trình bày cấu trúc cây phân cấp toàn bộ tính năng theo từng nhóm vai trò người dùng, giúp hội đồng và khách hàng nắm bắt bức tranh tổng thể hệ thống chỉ trong vài giây.

Kiến trúc Phân tầng & Clean Architecture:
- Nguyên tắc phụ thuộc hướng tâm (Dependency Rule): Tầng lõi nghiệp vụ (Entities / Domain Rules) nằm ở trung tâm và KHÔNG phụ thuộc vào framework web, database hay giao diện.
- Tách bạch lớp: Presentation (UI / Controllers) -> Application (Use Cases / Services) -> Domain (Models & Business Rules) -> Infrastructure (MongoDB, Redis, Cloudinary, Google Drive, Beeknoee LLM API). Nhờ đó hệ thống dễ kiểm thử, dễ bảo trì và có thể thay thế nhà cung cấp bên ngoài ít rủi ro nhất.`,
  },
  {
    documentTitle: 'Quy trình Phát triển Phần mềm Agile, Scrum và Đặc tả Yêu cầu (BRD, SRS, User Stories)',
    category: 'SystemDesign',
    rawText: `Agile là triết lý phát triển phần mềm lặp và tăng trưởng (Iterative & Incremental), đề cao sự linh hoạt trước thay đổi, hợp tác chặt chẽ với người dùng và bàn giao giá trị phần mềm chạy được sớm thay vì chờ đợi hàng tháng như mô hình Thác nước (Waterfall).

Khung làm việc Scrum gồm 3 vai trò, 3 tạo phẩm và 4 sự kiện chính:
- Vai trò: Product Owner (PO — quản lý tầm nhìn và ưu tiên Product Backlog), Scrum Master (điều phối quy trình, gỡ bỏ rào cản cho nhóm) và Developers (tự tổ chức thiết kế, lập trình, kiểm thử).
- Tạo phẩm (Artifacts): Product Backlog (danh sách yêu cầu ưu tiên toàn dự án), Sprint Backlog (các đầu việc cam kết hoàn thành trong Sprint hiện tại) và Increment (phần sản phẩm hoàn chỉnh đạt Definition of Done - DoD).
- Sự kiện (Events) trong mỗi Sprint (1–4 tuần): Sprint Planning (lập kế hoạch), Daily Scrum (họp đứng 15 phút đồng bộ tiến độ và trở ngại), Sprint Review (demo sản phẩm chạy thật cho stakeholder) và Sprint Retrospective (nhìn lại và cải tiến quy trình làm việc).

Phân biệt các tài liệu đặc tả nghiệp vụ & kỹ thuật (dành cho BA/PM):
- BRD (Business Requirements Document): Tài liệu cấp cao mô tả mục tiêu kinh doanh, vấn đề cần giải quyết, phạm vi dự án, KPI thành công và các bên liên quan ("TẠI SAO cần làm?").
- SRS (Software Requirements Specification): Tài liệu kỹ thuật chi tiết mô tả cả Yêu cầu chức năng (Functional Requirements — hệ thống phải làm gì) và Yêu cầu phi chức năng (Non-Functional Requirements — hiệu năng, bảo mật, độ sẵn sàng, khả năng chịu tải).
- User Story & Acceptance Criteria (AC): Viết theo mẫu chuẩn: "Với tư cách là [vai trò], tôi muốn [chức năng] để [giá trị mang lại]". Đi kèm tiêu chí chấp nhận (Given - When - Then) giúp lập trình viên và tester hiểu thống nhất thế nào là hoàn thành.

Ước lượng công việc và quản lý ưu tiên:
- Dùng Story Points (theo dãy Fibonacci: 1, 2, 3, 5, 8, 13) qua Planning Poker để đánh giá độ phức tạp và rủi ro tương đối thay vì chỉ đếm giờ.
- Áp dụng phương pháp MoSCoW (Must have, Should have, Could have, Won't have) để ưu tiên chắc chắn hoàn thành các tính năng cốt lõi trước hạn báo cáo/phát hành.`,
  },
  {
    documentTitle: 'Mạng Máy tính Nền tảng: Mô hình OSI/TCP-IP, HTTP/HTTPS, TLS Handshake, DNS và CORS',
    category: 'Networking',
    rawText: `Kiến thức mạng máy tính là nền tảng giúp lập trình viên xử lý sự cố triển khai thực tế (hosting, tên miền, SSL, lỗi CORS, webhook và tối ưu tốc độ tải trang).

So sánh mô hình OSI (7 tầng) và TCP/IP (4 tầng):
- OSI gồm 7 tầng: Physical (1), Data Link (2), Network (3 - IP), Transport (4 - TCP/UDP), Session (5), Presentation (6), Application (7 - HTTP, DNS, WebSocket).
- So sánh TCP và UDP ở tầng Transport: TCP hướng kết nối, bắt tay 3 bước (3-way Handshake: SYN -> SYN-ACK -> ACK), đảm bảo gói tin đến đủ và đúng thứ tự (dùng cho HTTP, DB, email); UDP không kết nối, độ trễ cực thấp nhưng chấp nhận mất gói (dùng cho livestream, gọi video, DNS cơ bản, game online).

Hệ thống phân giải tên miền (DNS) và HTTPS / TLS:
- DNS chuyển đổi tên miền dễ nhớ (study-hub-vn.vercel.app) sang địa chỉ IP máy chủ thông qua chuỗi truy vấn: Browser/OS Cache -> Recursive Resolver -> Root Server -> TLD Server (.app/.com) -> Authoritative Name Server.
- HTTPS là HTTP chạy trên kênh mã hóa TLS/SSL. Trong TLS Handshake, Client và Server xác thực chứng chỉ số (Certificate Authority - CA) bằng mật mã bất đối xứng (RSA/ECDHE) để thỏa thuận một khóa phiên (Session Key), sau đó dùng mã hóa đối xứng (AES-GCM) cực nhanh để bảo vệ toàn bộ dữ liệu trên đường truyền.

Sự phát triển của HTTP (1.1 vs 2 vs 3):
- HTTP/1.1 hỗ trợ Keep-Alive nhưng bị nghẽn đầu hàng (Head-of-Line Blocking) nên trình duyệt phải mở nhiều kết nối TCP.
- HTTP/2 truyền dữ liệu dạng nhị phân, ghép kênh (Multiplexing) nhiều request/response song song trên một kết nối TCP và nén header (HPACK).
- HTTP/3 chạy trên giao thức QUIC (nền UDP), giảm độ trễ bắt tay và loại bỏ nghẽn đầu hàng ở tầng vận chuyển.

Cơ chế CORS (Cross-Origin Resource Sharing):
Là chính sách bảo mật của trình duyệt (Same-Origin Policy) chặn trang web từ một nguồn gốc (scheme + domain + port, ví dụ https://study-hub-vn.vercel.app) tự ý đọc phản hồi API từ nguồn gốc khác (https://study-hub-vn.onrender.com) trừ khi máy chủ backend trả về đúng header Access-Control-Allow-Origin. Với các request phức tạp (PUT/DELETE hoặc kèm header Authorization/JSON), trình duyệt gửi trước một request thăm dò OPTIONS (Preflight Request). Lưu ý: CORS chỉ áp dụng trên trình duyệt, không chặn Postman/curl hay webhook server-to-server.`,
  },
  {
    documentTitle: 'Học máy (Machine Learning): Supervised vs Unsupervised, Overfitting, Cross-Validation và Chỉ số Đánh giá',
    category: 'AI',
    rawText: `Học máy (Machine Learning - ML) là nhánh của Trí tuệ nhân tạo cho phép hệ thống tự học các quy luật từ dữ liệu để đưa ra dự đoán hoặc quyết định mà không cần lập trình cứng từng luật if-else.

Ba nhóm học máy chính:
1. Học có giám sát (Supervised Learning): Dữ liệu huấn luyện đã có sẵn nhãn đầu ra (Ground Truth). Chia thành 2 bài toán lớn: Phân loại (Classification — dự đoán nhãn rời rạc như đạt/chưa đạt, spam/không spam) và Hồi quy (Regression — dự đoán giá trị liên tục như giá nhà, doanh thu). Thuật toán phổ biến: Linear/Logistic Regression, Decision Tree, Random Forest, XGBoost, SVM.
2. Học không giám sát (Unsupervised Learning): Dữ liệu chưa có nhãn, mô hình tự tìm cấu trúc ẩn như gom cụm người dùng (K-Means, DBSCAN) hoặc giảm chiều dữ liệu trực quan hóa (PCA, t-SNE).
3. Học tăng cường (Reinforcement Learning): Tác tử (Agent) học hành động tối ưu qua tương tác thử-sai với môi trường thông qua tín hiệu thưởng/phạt (Reward).

Overfitting, Underfitting và Cân bằng Bias-Variance:
- Underfitting (High Bias): Mô hình quá đơn giản, không học được quy luật nên sai cả trên tập huấn luyện lẫn tập kiểm thử. Cách sửa: tăng độ phức tạp mô hình, bổ sung đặc trưng (Feature Engineering).
- Overfitting (High Variance): Mô hình học thuộc lòng cả nhiễu trong tập huấn luyện (điểm Train rất cao nhưng Test rất thấp). Cách khắc phục: thu thập thêm dữ liệu, Regularization (L1 Lasso / L2 Ridge), Dropout (trong mạng nơ-ron), Early Stopping hoặc giảm độ sâu cây quyết định.

Cross-Validation và Các chỉ số đánh giá chuẩn:
- K-Fold Cross-Validation: Chia dữ liệu thành K phần đều nhau, lặp K lần lấy 1 phần làm tập đánh giá (validation) và K-1 phần để huấn luyện nhằm đánh giá khách quan, chống rò rỉ dữ liệu (Data Leakage).
- Với bài toán Phân loại (đặc biệt khi dữ liệu mất cân bằng lớp): Không nên chỉ nhìn Accuracy! Phải kết hợp Confusion Matrix để tính Precision (trong các ca dự đoán dương tính, bao nhiêu % đúng), Recall (trong các ca dương tính thật, bắt được bao nhiêu %), F1-Score (trung bình điều hòa của Precision và Recall) và ROC-AUC.
- Với bài toán Hồi quy: dùng MAE (Mean Absolute Error), MSE/RMSE (phạt nặng sai số lớn) và R-squared (R² — mức độ giải thích biến thiên của dữ liệu).`,
  },
  {
    documentTitle: 'Học sâu (Deep Learning), Mạng Nơ-ron (CNN, RNN) và Kiến trúc Transformer / Self-Attention',
    category: 'AI',
    rawText: `Học sâu (Deep Learning) là tập con của Học máy sử dụng các Mạng nơ-ron nhân tạo nhiều lớp (Deep Neural Networks) có khả năng tự động trích xuất đặc trưng phân cấp từ dữ liệu phi cấu trúc như văn bản, hình ảnh và âm thanh.

Cơ chế huấn luyện mạng nơ-ron (Forward & Backpropagation):
- Lan truyền xuôi (Forward Propagation): Dữ liệu đi qua từng lớp nhân trọng số (W * x + b) và hàm kích hoạt phi tuyến (ReLU, GELU, Sigmoid, Softmax) để tạo ra dự đoán.
- Hàm mất mát (Loss Function): Đo mức độ sai lệch giữa dự đoán và nhãn thật (Cross-Entropy cho phân loại, MSE cho hồi quy).
- Lan truyền ngược (Backpropagation) & Tối ưu hóa (Optimizer): Áp dụng quy tắc đạo hàm chuỗi (Chain Rule) tính gradient theo từng trọng số, rồi cập nhật trọng số bằng các thuật toán như SGD, Momentum hoặc AdamW theo tốc độ học (Learning Rate) nhằm giảm dần sai số.

Hai kiến trúc chuyên biệt kinh điển:
- CNN (Convolutional Neural Network): Dùng bộ lọc tích chập (Kernels/Filters) trượt trên ảnh để học đặc trưng cục bộ từ cạnh, góc đến vật thể hoàn chỉnh, kết hợp Pooling giảm kích thước. Rất hiệu quả trong thị giác máy tính (Computer Vision).
- RNN / LSTM / GRU: Xử lý dữ liệu chuỗi (văn bản, chuỗi thời gian) theo trình tự từ trái sang phải. Dù LSTM cải thiện hiện tượng tiêu biến đạo hàm (Vanishing Gradient) nhưng vẫn phải xử lý tuần tự nên khó song song hóa trên GPU và kém hiệu quả với ngữ cảnh rất dài.

Kiến trúc Transformer và Cơ chế Self-Attention:
Ra mắt trong bài báo "Attention Is All You Need" (2017), Transformer loại bỏ hoàn toàn đệ quy tuần tự, cho phép xử lý toàn bộ câu song song trên GPU và là nền móng của mọi mô hình ngôn ngữ lớn (LLM) hiện đại như Gemini, Claude và GPT.
- Cơ chế Self-Attention (Query - Key - Value): Mỗi token trong câu tính độ liên quan (trọng số chú ý) tới tất cả các token khác thông qua công thức Attention(Q, K, V) = softmax((Q * K^T) / sqrt(d_k)) * V.
- Multi-Head Attention: Cho phép mô hình tập trung đồng thời vào nhiều loại quan hệ khác nhau (ngữ pháp, ngữ nghĩa, đại từ thay thế).
- Positional Encoding: Vì không duyệt tuần tự nên cần cộng thêm thông tin vị trí vào vector đầu vào để mô hình hiểu trật tự từ trong câu.`,
  },
  {
    documentTitle: 'Kiến trúc RAG (Retrieval-Augmented Generation), Vector Embedding, Chunking và Hệ thống Multi-Agent AI',
    category: 'AI',
    rawText: `RAG (Retrieval-Augmented Generation) là kiến trúc kết hợp giữa Truy xuất thông tin ngữ nghĩa (Semantic Retrieval) và Mô hình ngôn ngữ lớn (LLM) nhằm bổ sung kiến thức riêng tư, cập nhật mới nhất của hệ thống vào ngữ cảnh trả lời và hạn chế tối đa hiện tượng ảo giác (Hallucination).

Quy trình 2 giai đoạn của hệ thống RAG:
1. Giai đoạn Nạp tri thức (Offline Indexing / Ingestion):
   - Thu thập tài liệu gốc (giáo trình, thông tin khóa học, lộ trình học tập).
   - Phân đoạn (Chunking): Chia văn bản dài thành các đoạn nhỏ theo ranh giới ngữ nghĩa tự nhiên (đoạn văn \\n\\n, câu) kèm độ chồng lấp (chunkOverlap) để không làm đứt gãy ý nghĩa ở mép cắt.
   - Nhúng Vector (Embedding): Đưa từng chunk qua mô hình embedding (như Google text-embedding-004 tạo vector 768 chiều) để biểu diễn ngữ nghĩa thành tọa độ số học và lưu vào CSDL Vector (MongoDB Atlas Vector Search hoặc Cosine Similarity).
2. Giai đoạn Truy vấn & Sinh câu trả lời (Online Retrieval & Generation):
   - Câu hỏi của người dùng được chuyển thành vector truy vấn cùng không gian 768 chiều.
   - Tính độ tương đồng Cosine Similarity = (A . B) / (||A|| * ||B||) giữa vector câu hỏi và các vector chunks, lọc theo ngưỡng minScore và lấy Top-K đoạn liên quan nhất.
   - Đưa Top-K đoạn tri thức này kèm câu hỏi vào prompt hệ thống (Grounding Context) yêu cầu LLM chỉ trả lời bám sát dữ liệu được cung cấp, đồng thời trích dẫn rõ nguồn hoặc khóa học có thật trong hệ thống.

Kiến trúc Multi-Agent AI (Đa tác tử) trong phân tích quản trị (như StudyHub Admin AI):
Thay vì giao toàn bộ việc phức tạp cho một prompt khổng lồ duy nhất dễ sinh lỗi và ảo giác số liệu, hệ thống chia tách trách nhiệm (Separation of Concerns) thành nhiều tác tử chuyên biệt điều phối bởi một Orchestrator:
- Supervisor Agent: Phân loại mức độ câu hỏi (Level 0 giao tiếp, Level 1 đếm số đơn giản, Level 2 biểu đồ, Level 3 phân tích chuyên sâu), quản lý luồng chạy và cơ chế dự phòng (fallback).
- Research Agent: Đọc hiểu ý định tiếng Việt, xác định khoảng thời gian và lựa chọn các collection/metrics cần truy xuất.
- Data Analyst Agent + QueryGuard: Chuyển kế hoạch thành MongoDB Aggregation Pipeline an toàn tuyệt đối (100% read-only, chặn $out/$merge/$where, ẩn trường nhạy cảm, giới hạn thời gian và số bản ghi).
- Math Cross-Checker (Ground Truth): Kiểm chứng độc lập con số trực tiếp bằng mã nguồn xác định (deterministic) trên MongoDB để đảm bảo báo cáo chính xác tuyệt đối, triệt tiêu sai lệch tính toán của LLM.
- Visualization Agent & Insight Agent: Chạy song song để tạo cấu hình biểu đồ JSON (đã qua Schema Validator) và diễn giải nhận định kinh doanh bằng ngôn ngữ đời thường, dễ hiểu cho nhà quản trị.`,
  },
];

async function seedRAG() {
  try {
    if (process.platform === 'win32') {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/studyhub';
    console.log('🔄 Đang kết nối MongoDB...');
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    console.log('✅ Đã kết nối MongoDB thành công.');

    console.log(`\n📚 Đang xử lý ${KNOWLEDGE_DOCUMENTS.length} tài liệu học thuật cho Vector RAG...`);

    let totalChunksCreated = 0;

    for (const doc of KNOWLEDGE_DOCUMENTS) {
      console.log(`\n--- Phân đoạn tài liệu: "${doc.documentTitle}" (${doc.category}) ---`);

      // 1. Chunking (using exact option name expected by chunker.js: chunkOverlap)
      const chunks = chunkText(doc.rawText, {
        chunkSize: 650,
        chunkOverlap: 80,
      });

      console.log(`  -> Tạo được ${chunks.length} chunks.`);

      // 2. Xóa các chunk cũ của tài liệu này nếu có
      await KnowledgeChunk.deleteMany({ documentTitle: doc.documentTitle });

      // 3. Batch Embedding (Contextual Chunking: prepend title & category so mid-doc chunks retain topic context)
      const chunkTexts = chunks.map((c) => `${doc.documentTitle} (${doc.category})\n${c.content}`);
      console.log(`  -> Đang sinh Vector Embedding (768 chiều, kèm ngữ cảnh tiêu đề)...`);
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
