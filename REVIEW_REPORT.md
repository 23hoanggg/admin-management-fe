# Code Review Report — `admin-fe`

- **Cập nhật lần cuối:** 2026-12-27
- **Trạng thái mã nguồn:** Nhánh `main` (commit `96c7d38` + working tree hiện tại: hoàn tất dọn dẹp `[P3-1]` và `[P3-2]`)
- **Kiểm tra tĩnh:** `pnpm lint` (đã bật `@tanstack/eslint-plugin-query`, 0 lỗi), `pnpm exec tsc --noEmit` (0 lỗi)
- **Nguyên tắc báo cáo:** Chỉ ghi nhận vấn đề, vị trí và tác động (Issues Only — không kèm giải pháp); phạm vi đánh giá bám sát quy mô một ứng dụng admin nội bộ trên Next.js 16 + React 19 + TanStack Query v5 + Better Auth.

---

## Tổng quan Checklist

| Nhóm | Đã xử lý (`[x]`) | Còn lại (`[ ]`) | Trọng tâm |
| :--- | :---: | :---: | :--- |
| **Resolved** | 25 | — | Đã xử lý toàn bộ 25/25 hạng mục từ P0 đến P3 |
| **P0 — Critical** | — | 0 | Đã xử lý hết (0 issue còn lại) |
| **P1 — High** | — | 0 | Đã xử lý hết (0 issue còn lại) |
| **P2 — Medium** | — | 0 | Đã xử lý hết (0 issue còn lại) |
| **P3 — Low** | — | 0 | Đã xử lý hết (0 issue còn lại) |

---

## Đã xử lý (Resolved)

- [x] **[Security / Route Handler]** Xóa endpoint không xác thực `app/api/images/[imageName]/route.ts` (lỗ hổng Path Traversal + không check auth + nén AVIF trực tiếp) và ảnh nguồn `storage/images/IMG_6392.jpeg`; chuyển `app/dashboard/jobs/[id]/shelves/page.tsx` sang `jobEditorImageUrl(id)` có `encodeURIComponent(id)`.
- [x] **[Security / Git]** Gỡ `.env` khỏi Git index và toàn bộ lịch sử commit (cả local `main` lẫn `origin/main`), xóa ngoại lệ `!.env` trong `.gitignore`, bổ sung `.env.example`.
- [x] **[Config]** Validate fail-fast cho `NEXT_PUBLIC_API_URL` và chuẩn hóa loại bỏ dấu `/` dư ở cuối trong `app/lib/config.ts`.
- [x] **[Config]** Xóa entry sai chính tả `"features/shelves/components/ItemEditModel"` trong `tsconfig.json`.
- [x] **[Auth / Routing]** Bổ sung `proxy.ts` (Next.js 16 convention) chặn sơ bộ `/dashboard/:path*` (đã bỏ `console.log(sessionCookie)`), tạo `app/lib/dal.ts` và tách `app/dashboard/layout.tsx` thành Server Component gọi `verifySession()` để chặn Cookie Spoofing ở lần tải trang đầu tiên.
- [x] **[P0-1 / Auth & API Client]** Tạo `app/lib/api-client.ts` (`ApiError` giữ HTTP status + `apiFetch` dùng chung và đọc `body.message`), chuẩn hóa toàn bộ `app/lib/api/{jobs,pdf,products,users}.ts` (kèm `encodeURIComponent(id)` trong `pdf.ts`), và cấu hình `QueryCache`/`MutationCache` + không retry 4xx trong `app/providers.tsx` để dọn cache và redirect `/login` khi gặp `401 Unauthorized`.
- [x] **[P0-2 / Shelf Editor non-admin]** Chặn chọn chỉnh sửa khi `canEdit === false` trong `features/shelves/components/ShelfEditor.tsx` và chỉ kích hoạt `editingId` trong `features/shelves/components/ImageArea.tsx` khi có `draft`, khắc phục lỗi biến mất polygon và khóa tương tác toàn ảnh cho non-admin.
- [x] **[P0-3 / EditItemModal Strict Mode]** Thêm guard `!dialog.open` + cleanup `dialog.close()` trong `useEffect`, xử lý `Esc` qua `onCancel` (tránh Strict Mode cleanup đóng nhầm modal), truyền `isSaving`/`error` + `mutation.reset()` khi đóng, và chặn submit khi `name`/`shelfDigit` rỗng trong `features/shelves/components/EditItemModal.tsx`, `ShelfEditor.tsx`, `useShelfEditor.ts`.
- [x] **[P1-1 / Dashboard `@modal` & `DashboardShell`]** Xóa slot `@modal` (`(..)login`, `(..)register`, `default.tsx`) và `AuthModal.tsx` không còn phù hợp khi `/dashboard/*` đã có auth guard, gỡ prop `isModal` ở `LoginForm`/`RegisterForm`, và chuyển `DashboardShell.tsx` sang `useSelectedLayoutSegment() === null`.
- [x] **[P1-2 / Auth & Impersonate Cache Isolation]** Gọi `queryClient.clear()` khi đăng nhập/đăng ký (`LoginForm.tsx`, `RegisterForm.tsx`), và xóa `["users"]` + inactive cache kèm `resetQueries({ type: "active" })` khi impersonate/stop impersonating (`@user/page.tsx`, `@activity/page.tsx`).
- [x] **[P1-3 / Auth Error Handling & Logout Redirect]** Bọc `try/catch/finally` và reset `errorMessage` trong `LoginForm.tsx`/`RegisterForm.tsx`, chuyển `logout` sang `useMutation` có `cancelQueries()`, chống double-click, hiển thị lỗi cho cả `logout` lẫn `stopImpersonate`, và điều hướng `router.replace("/login")` sau khi đăng xuất (`@activity/page.tsx`).
- [x] **[P1-4 / PDF Editor Save Optimization & Race Condition]** Trong `features/pdf/hooks/usePdfEditor.ts`, `PdfViewer.tsx`, `PageImage.tsx`: chỉ gửi request cho các `runpodDetails` và `addedBoxes` thực sự thay đổi qua `Promise.all`, đồng thời khóa thao tác chỉnh sửa/vẽ box khi `isSaving === true` để chặn Race Condition ghi đè mất chỉnh sửa mới.
- [x] **[P1-5 / ShelfEditor Stale State & Hot Path Logs]** Bỏ `useState(initialItems)` trong `features/shelves/hooks/useShelfEditor.ts` (dùng trực tiếp dữ liệu TanStack Query + `setQueryData`), thêm `key={id}` cho `<ShelfEditor>` ở `app/dashboard/jobs/[id]/shelves/page.tsx`, và xóa sạch toàn bộ `console.log` hoạt động trong `MagnifierLens.tsx`, `useDragToScroll.ts`, `PageImage.tsx`, `useBoxInteraction.ts`.
- [x] **[P2-6 (một phần) / `Promise.allSettled`, `memo(BoxLayer)` & `MagnifierLens` size]** Chuyển `saveMutation` ở `usePdfEditor.ts` sang `Promise.allSettled(requests)` (chờ xong hết request song song trước khi invalidate), bọc `memo(BoxLayer)` trong `BoxLayer.tsx` để tránh re-render toàn bộ bounding box 60fps khi rê kính lúp, và cập nhật động `imageSize` trong `MagnifierLens.tsx` khi zoom/resize.
- [x] **[P2-1 / Error Boundaries, `(overview)` Route Group & Cấu trúc thư mục]** Thêm `app/error.tsx`, `app/global-error.tsx` (đã `import "./globals.css"`), `app/not-found.tsx`; gom Parallel Routes (`@activity`, `@admin`, `@user`) vào Route Group `app/dashboard/(overview)/` (bỏ toàn bộ `default.tsx` và `DashboardShell.tsx`); tách `components/` và `lib/` ra ngoài `app/`; chuẩn hóa private folder `_components/` cho các route con; chuyển API sang `features/pdf/api/pdf.ts` và `features/shelves/api/editor.ts` (0 Bidirectional Coupling, 0 deep import vượt barrel `index.ts`).
- [x] **[P2-2 / Password Validation & Atomic User Cache Sync]** Chặn mật khẩu chỉ gồm khoảng trắng trong `app/lib/schemas/user.schema.ts`, bỏ kiểm tra `.trim()` bất nhất ở `app/lib/api/users.ts`, và chuyển `invalidateQueries({ queryKey: ["users"] })` sang `onSettled` trong `UpdateUserForm.tsx`.
- [x] **[P2-3 / Delete 404 Refetch & Out-of-Range Pagination]** Gọi `removeQueries` trước khi điều hướng + invalidate chính xác danh sách/bộ đếm (`["jobs"]` exact, `["pdf", "list"|"recent"|"count"]`) ở `jobs/[id]/page.tsx` và `pdf/[id]/page.tsx`; tự kẹp `safePage` và đồng bộ `onPageChange(totalPages)` khi `page > totalPages` trong `app/components/Pagination.tsx`.
- [x] **[P2-4 / Upload PDF, Image Fallback & Canvas/SVG Edge Cases]** Kiểm tra `.pdf` khi kéo-thả & khóa controls khi uploading (`PdfUploader.tsx`), hiển thị lỗi `getPdfConfig` & thêm `noopener,noreferrer` (`pdf/page.tsx`), thêm fallback `onError` ở `PageImage.tsx`/`PageThumbnail.tsx`, thêm nút đóng cho toast `saveError` (`ShelfEditor.tsx`), chặn chia `0` (`geometry.ts`), thêm fallback cho `createBoxKey` (`details.ts`), thêm `onPointerCancel` + `touch-none` (`EditablePolygon.tsx`) và guard mảng rỗng (`StaticPolygon.tsx`).
- [x] **[P2-5 / DAL Runtime Check, `api-client.ts` & `config.ts`]** Kiểm tra kiểu runtime trong `lib/dal.ts`, xử lý `message: []` + thêm cờ `isRedirectingToLogin` chống gọi lặp `window.location.replace` trong `lib/api-client.ts`, và khôi phục `.trim()` ở `lib/config.ts`. *(Giữ `await verifySession()` tại `app/dashboard/layout.tsx` và `retry: false` tại `app/providers.tsx` là lựa chọn thực dụng phù hợp cho admin dashboard nội bộ.)*
- [x] **[P2-6 / PDF Editor `beforeunload`]** Lắng nghe sự kiện `beforeunload` kèm cleanup trong `features/pdf/hooks/usePdfEditor.ts` khi `hasUnsavedChanges === true`.
- [x] **[P3-1 / Typo CSS/UI & Empty State]** Sửa `items-eznd` → `items-end` (`app/dashboard/jobs/page.tsx`), `"Editingl"` → `"Editing"` (`ItemCard.tsx`), và tách empty state `query.trim() !== ""` vs `"No items yet."` (`InfoList.tsx`).
- [x] **[P3-1 / UX & State nhỏ ở Modal, Form & Thumbnail]** Bổ sung `removeMutation.error` và disable `Ban`/`Unban` khi pending (`@user/page.tsx`); disable `Cancel` và hỗ trợ phím `Esc` (`CreateUserForm.tsx`, `UpdateUserForm.tsx`); đưa `setIsDeleting(false)` vào `finally` + chặn `Esc` lúc đang xóa (`DeleteButton.tsx`); reset `name`/`renameMutation` khi mở `Rename` và disable `Cancel` (`ShelvesSection.tsx`); thêm `openInfo` reset lỗi và ẩn toast ngoài khi mở `EditItemModal` (`ShelfEditor.tsx`, `useShelfEditor.ts`); thay `hidden` bằng `opacity-0` + callback `ref` kiểm tra `img.complete` (`PageThumbnail.tsx`).
- [x] **[P3-2 / Dependencies thừa, ESLint Plugin Query & Dead Code]** Gỡ `sharp`, `@types/sharp`, `@tanstack/react-query-devtools` khỏi `package.json` (và `sharp: false` khỏi `pnpm-workspace.yaml`); bật `@tanstack/eslint-plugin-query` trong `eslint.config.mjs`; xóa dead code `getUser`/`setRole` (`lib/api/users.ts`) và `polygonToBBox` (`features/shelves/utils/geometry.ts`); đổi tên `ItemEditModal` → `EditItemModal` khớp tên file `EditItemModal.tsx`.

---

## P0 — Critical (Cần xử lý trước tiên)

*(Không còn issue P0 nào — toàn bộ mục P0 đã được xử lý.)*

---

## P1 — High (Ưu tiên cao)

*(Không còn issue P1 nào — các phần nhỏ còn sót của PDF Save & `MagnifierLens` đã chuyển sang `[P2-6]`.)*

---

## P2 — Medium (Ưu tiên trung bình)

*(Không còn issue P2 nào — toàn bộ mục P2 đã được xử lý.)*

---

## P3 — Low (Nice-to-have / Dọn kỹ thuật)

*(Không còn issue P3 nào — toàn bộ checklist đã hoàn thành.)*

---

## Giải thích khái niệm & từ khóa quan trọng

* **Partial Rendering**: Cơ chế của Next.js App Router chỉ render lại các route segment thay đổi khi chuyển trang client-side; các `layout.tsx` dùng chung phía trên được giữ nguyên và không chạy lại.
* **Streaming**: Cơ chế gửi từng phần giao diện từ server xuống trình duyệt ngay khi sẵn sàng thay vì chờ toàn bộ các lệnh `await` ở cấp layout hoàn tất.
* **Parallel Routes & Soft Navigation**: *Parallel Routes* cho phép render đồng thời nhiều slot (`@folder`) trong cùng layout; khi *Soft Navigation* (điều hướng client bằng `<Link>`), slot nào không khớp URL đích sẽ giữ nguyên trạng thái active cũ.
* **Intercepting Routes**: Quy ước `(.)`, `(..)` cho phép chặn một route khác để hiển thị ngay trong layout hiện tại (như modal) trong khi vẫn đổi URL trên thanh địa chỉ.
* **Stale State**: Trạng thái cục bộ (local state) đã lỗi thời so với nguồn dữ liệu thật (server hoặc TanStack Query cache).
* **N+1 Request & Partial Failure**: Gửi nhiều request riêng lẻ lần lượt cho từng phần tử thay vì chỉ gửi phần thay đổi; *Partial Failure* xảy ra khi một request giữa chừng thất bại khiến dữ liệu bị ghi nửa chừng, mất đồng bộ giữa client và server.
* **Race Condition**: Lỗi xảy ra khi hai thao tác bất đồng bộ diễn ra đan xen (ví dụ người dùng chỉnh sửa tiếp trong lúc request Save cũ đang chờ phản hồi) và kết quả trả về sau ghi đè làm mất thay đổi mới.
* **Unhandled Promise Rejection**: Một `Promise` bị reject do lỗi mạng/runtime nhưng không có `try/catch` hoặc `.catch()` xử lý.
* **Hot Path**: Đoạn code thực thi liên tục với tần suất cao (như `mousemove`, `pointermove`), nơi log thừa hoặc re-render toàn cây component gây tụt FPS rõ rệt.
* **Bidirectional Coupling & Barrel File**: *Bidirectional Coupling* là phụ thuộc hai chiều giữa hai tầng/module (`app/` ↔ `features/`); *Barrel File* (`index.ts`) là điểm export công khai duy nhất của một module để ẩn cấu trúc nội bộ.
* **Dead Code**: Hàm hoặc đoạn mã tồn tại trong dự án nhưng không bao giờ được gọi.
* **Accessibility (a11y)**: Mức độ hỗ trợ thao tác bàn phím và công cụ trợ năng (ví dụ phím `Esc`, `role="dialog"`, `aria-modal`, `aria-label`).
