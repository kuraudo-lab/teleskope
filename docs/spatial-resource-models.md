# Spatial resource model atlas

Research and implementation: 2026-12-05. 65 registered resource models, plus the existing zoomed-out namespace aggregate. Each canonical kind has its own recipe; related kinds share construction primitives and family colors. The models are original procedural geometry, not imported official logos or a claimed official 3D standard.

## Reference basis

- [Kubernetes community icon set](https://github.com/kubernetes/community/blob/main/icons/README.md): a consistent visual vocabulary for different Kubernetes resource kinds. Used as a reference for type distinction; no icon assets copied.
- [AWS architecture icons](https://aws.amazon.com/architecture/icons/): distinguish cloud services/resources and their architectural roles. Applied as semantic guidance for separate compute blade, node group, cluster, add-on and insight forms, not as AWS branding.
- [Kiali topology](https://kiali.io/docs/features/topology/): node shape identifies component type. This supports distinguishing entities by silhouette in addition to color.
- [Kubernetes Nodes](https://kubernetes.io/docs/concepts/architecture/nodes/): nodes are worker machines, physical or virtual. The cabinet/blade forms are symbolic compute models, not assertions about physical hardware.
- [Kubernetes workloads](https://kubernetes.io/docs/concepts/workloads/) and [StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/): distinguish controllers, replica management, per-node agents and persistent state. Separate recipes represent Deployment, ReplicaSet, DaemonSet, StatefulSet, Job and CronJob.
- [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/) and [Storage Classes](https://kubernetes.io/docs/concepts/storage/storage-classes/): separate storage resource, claim and provisioning class. The disk, claim folio and storage catalog are our visual interpretations.
- [Gateway API overview](https://gateway-api.sigs.k8s.io/docs/concepts/api-overview/): distinguishes class, gateway and routing roles. These become template frames, listener gates and protocol junctions. Protocol signs distinguish related route forms.
- [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/) and [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/): credentials, permissions and bindings are separate concepts. Vaults, permission shields and binding links are our metaphors; they do not imply observed security guarantees.

## Visual contract

- Fixed geometry, counts, indicator lights, clocks, paths, meter ticks and symbols describe resource type only. They are not replicas, active traffic, measured capacity, success/failure, or evidence that data is encrypted.
- Graph data, identity, health badges, metrics and relationships remain the source of runtime truth.
- Kind matching ignores case and separators, with explicit aliases for graph names such as nodegroup, endpoint-slice, ec2-instance and pseudo-internet. A known custom-resource kind such as Gateway keeps its dedicated model. Unrecognized collected custom kinds use the CustomResource module; other unknown kinds use an explicitly neutral Resource model.
- Every kind has radius/height metadata used by hit targets, selection rings and relationship anchors. Mesh normals, bevels and light are evaluated in world space; sorting and back-face culling follow the orbit camera. Fade/morph still composites the whole miniature rather than individual transparent faces.
- The renderer remains Canvas 2D with no package, WebGL or runtime CDN dependency. Geometry recipes are cached. The classic view and default-off experimental flag are retained.
- A registered model does not cause a new resource to be collected or fabricated in the production graph. Custom kinds are open-ended; this catalog does not claim an exhaustive model for every third-party CRD.

## Complete model mapping

| Kind | Family | Model | Visual interpretation | Aliases |
|---|---|---|---|---|
| Node | Compute | Server cabinet | 服务器机柜：驱动器托盘、散热格栅、接口 | node |
| EC2Instance | Compute | Compute blade | 横置服务器单元，顶部计算芯片 | ec2-instance |
| Nodegroup | Compute | Rack group | 并列机柜与共同承载底架 | eks-nodegroup, node-group |
| Cluster | Compute | Cluster pavilion | 机柜环绕中央控制台的集群 | — |
| Namespace | Compute | Scope enclosure | 开放的六边形边界与分区底座 | — |
| Deployment | Workloads | Rollout carrier | 三枚运行舱与向前发布轨道 | — |
| ReplicaSet | Workloads | Replica carousel | 环形复制托盘上的相同运行舱 | — |
| ReplicationController | Workloads | Replica controller | 成对运行舱与独立控制器 | — |
| DaemonSet | Workloads | Agent array | 分布在四个主机座上的代理舱 | — |
| StatefulSet | Workloads | Stateful lanes | 有序运行舱各自连接独立存储盘 | — |
| Job | Workloads | Task console | 任务控制台与执行三角标记 | — |
| CronJob | Workloads | Scheduled task | 任务控制台上方的时钟 | — |
| Workload | Workloads | Controller cradle | 通用控制器与单运行舱 | — |
| Pod | Workloads | Runtime capsule | 圆角运行胶囊，带舷窗与束带 | — |
| Container | Workloads | Container module | 带肋条的小型运行容器 | running-container |
| ContainerImage | Workloads | Image layers | 多层只读镜像板与标签 | image, running-image |
| Service | Network | Network switch | 低矮网络交换机与前置端口排 | — |
| Ingress | Network | Entry gate | 单入口门框与向内路径 | — |
| Gateway | Network | Listener gateway | 双通道门架与多个监听端口 | — |
| IngressClass | Network | Ingress template | 单入口镂空模板板 | — |
| GatewayClass | Network | Gateway template | 双通道模板与配置齿轮 | — |
| GatewayRoute | Network | Route junction | 立体分流管道与路由牌 | — |
| HTTPRoute | Network | HTTP junction | 三向分流管道与 HTTP 协议牌 | — |
| GRPCRoute | Network | RPC junction | 成对通道与 gRPC 协议牌 | — |
| TCPRoute | Network | TCP circuit | 双向可靠连接管道与 TCP 协议牌 | — |
| UDPRoute | Network | Datagram path | 分段数据报路径与 UDP 协议牌 | — |
| TLSRoute | Network | Secure route | 路由管道与加密锁环 | — |
| EndpointSlice | Network | Endpoint patch panel | 可分片的端点接线排 | endpoint-slice |
| Endpoints | Network | Endpoint sockets | 独立的三叉终端插座 | endpoint |
| PersistentVolume | Storage | Storage volume | 带分层接缝的独立圆柱磁盘 | pv |
| PersistentVolumeClaim | Storage | Volume claim | 申请凭据与待绑定的存储盘 | pvc |
| StorageClass | Storage | Storage catalog | 分类货架上的多种磁盘规格 | — |
| CSIDriver | Storage | Storage adapter | 两端插头连接存储控制器 | — |
| CSINode | Storage | Host storage adapter | 服务器背板上的存储接口 | — |
| VolumeAttachment | Storage | Volume coupling | 磁盘与主机间的机械联接扣 | — |
| ConfigMap | Configuration | Configuration folio | 展开的配置页与键值行 | — |
| Secret | Configuration | Credential vault | 带锁孔和锁环的凭据保险箱 | — |
| RuntimeClass | Configuration | Runtime chassis | 开放运行底盘与处理器插槽 | — |
| ServiceAccount | Identity | Service identity | 带机器身份头像的证件牌 | — |
| Role | Identity | Permission shield | 单层权限盾牌 | — |
| ClusterRole | Identity | Cluster permission | 权限盾牌外围的全局环 | — |
| RoleBinding | Identity | Identity binding | 身份牌与权限牌之间的连环 | — |
| ClusterRoleBinding | Identity | Cluster binding | 全局底环上的身份权限连环 | — |
| ReferenceGrant | Identity | Reference permit | 两个作用域之间的授权桥 | — |
| NetworkPolicy | Policy | Network firewall | 带筛选开口的防火墙与边界 | — |
| PodDisruptionBudget | Policy | Availability guard | 保护运行舱的拱形护栏 | pdb |
| HorizontalPodAutoscaler | Policy | Scaling actuator | 运行舱两侧的伸缩轨和箭头 | hpa |
| ResourceQuota | Policy | Capacity gauge | 容量容器与刻度表 | — |
| LimitRange | Policy | Resource caliper | 带上下限挡块的卡尺 | — |
| BackendTLSPolicy | Policy | Backend encryption | 后端端口上的锁与保护盾 | — |
| BackendTrafficPolicy | Policy | Traffic regulator | 后端通道的节流阀 | — |
| XBackendTrafficPolicy | Policy | Extended regulator | 双节流阀与扩展插槽 | — |
| GatewayPolicy | Policy | Gateway guard | 门架边界上的策略盾 | — |
| CustomResourceDefinition | Extensions | Type blueprint | 带插槽的类型模板与构造图 | crd |
| CustomResource | Extensions | Extension module | 插入模板座的自定义模块 | customresourceinstance |
| APIService | Extensions | API connector | 双向 API 接口连接器 | — |
| MutatingWebhookConfiguration | Extensions | Mutation hook | 接入钩与编辑笔 | mutatingwebhook |
| ValidatingWebhookConfiguration | Extensions | Validation hook | 接入钩与校验筛网 | validatingwebhook |
| Addon | Extensions | Plug-in module | 带外露插脚的扩展模块 | eks-addon |
| EKSInsight | Extensions | Inspection lens | 报告底板上的检测透镜 | eks-insight |
| EKSInsightResource | Extensions | Inspected resource | 检测透镜下的具体资源与定位准线 | — |
| Internet | External | Internet globe | 经纬网球体与轨道支架 | pseudo-internet |
| ExternalEndpoint | External | External terminal | 外部连接天线与终端座 | pseudo-external-endpoint |
| Unresolved | External | Unresolved socket | 未接合的插口与问号标记 | pseudo-unresolved |
| Resource | External | Unknown resource | 中性多面体与类型问号 | — |

## Review and validation

The source-controlled atlas is [web/model-gallery.html](../web/model-gallery.html). From `web/`, run `npm ci` once, then `npm run model-gallery` to open http://127.0.0.1:18951/model-gallery.html. If a gallery server is already running, use its existing tab. It is a development review page, not part of the embedded report bundle.

The gallery defaults to **Form study 02 / 轻量版**, a compact visual proposal using shallow geometry, family silhouettes and semantic line marks for all 65 registered resource kinds. **当前版** switches to the existing production renderer at the same camera angle for comparison. The light renderer is shared by the production explorer and gallery in `web/src/domain/spatial-light-art.js`. The mapping table above documents the legacy detailed recipes, retained for gallery comparison. Neither variant's decorative layers represent replica counts or health.

The gallery supports type/family search, empty-state recovery, individual drag or keyboard orbit, shared orbit, top view and camera reset. A compact five-resource strip illustrates the forms in a relationship context; it is explicitly a design example, not collected graph evidence. The card grid and mobile layout are denser, with names outside the model silhouettes and no ornamental pedestals in the study.

Unit coverage checks graph/inventory identity preservation, former alias misses, known and unknown CRD handling, and a distinct finite recipe for every registered kind. Browser QA renders every model, checks that all 65 default-view canvas outputs differ, and inspects orbit and top views. Existing spatial tests cover the integrated graph, morph transitions, reduced motion, large layouts, selection, details and classic rollback.

## Integrated workspace

The production explorer now follows `web/spatial-review.html`: a 57px global header, 184px resource navigator, edge-aligned 292px inspector, flat namespace boundaries, and camera controls at the canvas edge. Top view is the default; Spatial preserves orbit, tilt and semantic zoom. Both use the same light resource models and graph identities. Graph and Table link to the existing topology and workload inventory.

Namespaces pack by actual size with 24 world-unit gutters. Within each namespace, ownership and resolved neighbors occupy adjacent slots; label truncation follows the camera scale, with full names available on hover and in the inspector. Top-view overviews show in-scope ownership/resolved edges for graphs up to 200 resources. Selecting a resource exposes its direct relationships, including cross-scope edges. Lines indicate graph evidence, not measured traffic; declared and inferred links are dashed.

The inspector shows relationships, collected runtime fields, configuration/metrics, then expandable evidence and raw inventory. Supported or unknown Advisor assessments no longer create warning states merely because a finding reference exists. No runtime data is fabricated.

Selection, camera, projection, detail tab and filters survive navigation and reload in session storage, scoped by cluster. Restore waits for the first graph publication, including live pages whose initial embedded graph is empty. Switching projection preserves the world point at the center of the viewport and the selected resource. The narrow layout uses an expandable resource navigator and a bottom inspector.

Open `?view=top` or `?view=spatial` to enter the explorer. The Classic view button returns to the existing topology. The static mock and gallery remain separate review surfaces.
