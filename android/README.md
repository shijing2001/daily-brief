# 今日份 Android 壳

这是一个最小的 WebView 壳：打开后直接加载
`https://shijing2001.github.io/daily-brief/today/`。

页面内容、字号、JSON 数据都在网页仓库里更新；这个 APK 不需要跟着重装。

## 构建

由 `.github/workflows/android.yml` 在 GitHub Actions 上构建。签名密钥通过仓库 Secrets
`ANDROID_KEYSTORE_BASE64` 和 `ANDROID_KEYSTORE_PASSWORD` 提供，不要写进仓库。
