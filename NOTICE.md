# Notices & Data Compliance

* The software, interactive studio code, and procedural 3D synthetic urban block generator written by the authors are MIT-licensed. This license does not grant rights to the accompanying manuscript, third-party benchmark datasets, trained foundation-model weights, or external repositories.
* **No Third-Party Point Cloud Data Redistributed:** This repository and its interactive HTML visualizer do **not** redistribute any raw or modified 3D point cloud data (`.txt`, `.ply`, `.las`, `.bin`, `.dav`) from UrbanBIS, SensatUrban, HRHD-HK, or SUM-Parts.
* Pre-rendered 2D qualitative figures (`docs/views/*.webp`, `docs/assets/*.webp`, `docs/assets/helsinki_*.png`) are provided strictly as visual illustrations accompanying the manuscript, not as a dataset. Obtain source benchmark data directly from their official portals and comply with their respective license terms:
  * **UrbanBIS** (Qingdao, Longhua, Wuhu, Lihu, Yuehai): Yang et al., *SIGGRAPH 2023* — https://vcc.tech/UrbanBIS (redistribution of original or modified data is prohibited by the UrbanBIS license; users may preview their own locally downloaded files strictly offline inside the browser via the local-file loader).
  * **SensatUrban** (Birmingham, Cambridge): Hu et al., *CVPR 2021* — https://github.com/QingyongHu/SensatUrban
  * **HRHD-HK** (Hong Kong): Li et al., *ISPRS JPRS* — https://github.com/maosuli/HRHD-HK
  * **SUM-Parts** (Helsinki): https://huggingface.co/datasets/gwxgrxhyz/SUM-Parts
* **Stage 3 Procedural 3D Scene:** The 3D urban block used in the live density-adaptive projection slider is 100% author-original synthetic geometry generated mathematically in client-side JavaScript (`webgl3d.js`).
* External model components (not bundled): PointTransformerV3, SegEarth-OV (CLIP ViT-B/16 + JBUOne), SAM 2, and OpenCLIP ViT-L/14@336. Obtain upstream code and weights under their respective licenses.
