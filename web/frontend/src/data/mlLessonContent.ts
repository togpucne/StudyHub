import type { LessonSection } from "@/types";

export const mlIntroSections: LessonSection[] = [
  {
    id: "intro",
    heading: "1. Giới thiệu",
    content: `Khi xây dựng một mô hình Machine Learning, chúng ta cần một phép đánh giá để xem mô hình sử dụng có hiệu quả không và để so sánh khả năng của các mô hình. Trong bài viết này, tôi sẽ giới thiệu các phương pháp đánh giá các mô hình classification.

Hiệu năng của một mô hình thường được đánh giá dựa trên tập dữ liệu kiểm thử (test data). Cụ thể, giả sử đầu ra của mô hình khi đầu vào là tập kiểm thử được mô tả bởi vector y_pred — vector dự đoán đầu ra với mỗi phần tử là class được dự đoán của một điểm dữ liệu trong tập kiểm thử. Ta cần so sánh giữa vector dự đoán y_pred này với vector class thật của dữ liệu, được mô tả bởi vector y_true.

Ví dụ với bài toán có 3 lớp dữ liệu được gán nhãn là 0, 1, 2. Có 10 điểm dữ liệu trong tập kiểm thử với các nhãn thực sự y_true = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2]. Giả sử bộ phân lớp dự đoán y_pred = [0, 1, 0, 2, 1, 1, 0, 2, 1, 2].

Có rất nhiều cách đánh giá một mô hình phân lớp: accuracy score, confusion matrix, ROC curve, Area Under the Curve, Precision and Recall, F1 score, Top R error, etc.

Trong Phần 1 này, tôi sẽ trình bày về accuracy score, confusion matrix, ROC curve, và Area Under the Curve.`,
  },
  {
    id: "accuracy",
    heading: "2. Accuracy",
    content: `Cách đơn giản và hay được sử dụng nhất là accuracy (độ chính xác). Cách đánh giá này tính tỉ lệ giữa số điểm được dự đoán đúng và tổng số điểm trong tập dữ liệu kiểm thử.

Trong ví dụ này, ta có thể đếm được có 6 điểm dữ liệu được dự đoán đúng trên tổng số 10 điểm. Vậy ta kết luận độ chính xác của mô hình là 0.6 (hay 60%).`,
    codeBlock: `from __future__ import print_function
import numpy as np

def acc(y_true, y_pred):
    correct = np.sum(y_true == y_pred)
    return float(correct)/y_true.shape[0]

y_true = np.array([0, 0, 0, 0, 1, 1, 1, 2, 2, 2])
y_pred = np.array([0, 1, 0, 2, 1, 1, 0, 2, 1, 2])
print('accuracy = ', acc(y_true, y_pred))
# accuracy = 0.6

from sklearn.metrics import accuracy_score
print('accuracy = ', accuracy_score(y_true, y_pred))`,
  },
  {
    id: "confusion",
    heading: "3. Confusion matrix",
    content: `Cách tính sử dụng accuracy chỉ cho biết bao nhiêu phần trăm lượng dữ liệu được phân loại đúng mà không chỉ ra cụ thể mỗi loại được phân loại như thế nào. Để đánh giá chi tiết hơn, chúng ta sử dụng confusion matrix.

Confusion matrix thể hiện có bao nhiêu điểm dữ liệu thực sự thuộc vào một class, và được dự đoán rơi vào class nào. Giá trị tại hàng thứ i, cột thứ j là số lượng điểm lẽ ra thuộc class i nhưng lại được dự đoán thuộc class j.`,
    table: `Total: 10 | Predicted 0 | Predicted 1 | Predicted 2
True: 0   |     2       |     1       |     1       | 4
True: 1   |     1       |     2       |     0       | 3
True: 2   |     0       |     1       |     2       | 3`,
    codeBlock: `def my_confusion_matrix(y_true, y_pred):
    N = np.unique(y_true).shape[0]
    cm = np.zeros((N, N))
    for n in range(y_true.shape[0]):
        cm[y_true[n], y_pred[n]] += 1
    return cm

cnf_matrix = my_confusion_matrix(y_true, y_pred)
print('Confusion matrix:')
print(cnf_matrix)
print('Accuracy:', np.diagonal(cnf_matrix).sum()/cnf_matrix.sum())

# [[2. 1. 1.]
#  [1. 2. 0.]
#  [0. 1. 2.]]`,
  },
  {
    id: "tpr-fpr",
    heading: "4. True/False Positive/Negative & ROC",
    content: `Cách đánh giá này thường được áp dụng cho các bài toán phân lớp có hai lớp dữ liệu. Lớp quan trọng hơn cần được xác định đúng được gọi là Positive (P), lớp còn lại là Negative (N).

TPR = TP/(TP + FN), FPR = FP/(FP + TN). ROC curve biểu diễn các điểm (FPR, TPR) khi thay đổi threshold từ 0 tới 1. AUC (Area Under the Curve) càng lớn thì mô hình càng tốt.`,
  },
  {
    id: "precision",
    heading: "5. Precision và Recall",
    content: `Với bài toán phân loại mà tập dữ liệu của các lớp chênh lệch nhau rất nhiều, Precision-Recall là phép đo hiệu quả thường được sử dụng.

Precision = TP / (TP + FP) — độ chính xác của các điểm tìm được.
Recall = TP / (TP + FN) — tỉ lệ bỏ sót các điểm positive (bằng TPR).

F1-score là harmonic mean của precision và recall: F1 = 2 × (precision × recall) / (precision + recall). F1 càng cao, bộ phân lớp càng tốt.`,
  },
];
