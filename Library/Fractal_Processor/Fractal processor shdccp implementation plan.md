Fractal Processor Implementation Plan
SHD-CCP 64-Bit Kernel Data Protocol as Projective Data Stream
Revision: 2.0 (29 December 2026)  
Status: Implementation Blueprint  
Changed in 2.0: the plan's own ZONE / TYPE / SEQ / PAYLOAD word is gone. Every word now uses one of the [twelve default kernel layouts](https://github.com/BioChainAI/SHD-CCP/blob/main/SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.md), and section 1.4 places those words on the [Abrahamic Cube](https://biochainai.github.io/Ebayednoob/Pages/Abrahamic%20Cube/). Part VIII lists every change.  
Reference code: [`cube-kernel.mjs`](cube-kernel.mjs), checked by `tests/unit/fractal-cube.test.mjs`  
Anchored to: SHD-CCP Protocol v1.0, QRE Architectural Specification v1.5, 10GbE CSharp Whitepaper
---
Part I — Conceptual Foundation
1.1 The Fractal Processor Model
A fractal processor is a computational architecture where the same processing topology recurs self-similarly at every scale: a single compute node, a multi-node cluster, and the full network fabric all share the same structural invariants. This is not a metaphor — it is the design constraint that enables horizontal scaling without rewriting the protocol core.
The SHD-CCP protocol is inherently fractal-ready because:
The trefoil knot parametric equations `x = sin(t) + 2sin(2t)`, `y = cos(t) - 2cos(2t)`, `z = -sin(3t)` are point-independent. Each point `t_i` is computed by the same O(1) kernel regardless of scale.
The triple-stream architecture (primary / inverse / phase-shifted) maps directly onto a 3-lane parallel pipeline that looks identical whether instantiated on one CPU core or across 300 nodes.
The 4th phase `P₄(t) = P₁(t) ⊕ P₂(t) ⊕ P₃(t + φ)` is a XOR-reduce across streams, so it can be computed in parallel as a tree. It is a check lane: any one lost stream is the XOR of the other three. It is not a data stream (section 1.4).
The 64-bit kernel word is the fractal atom: every projection, every stream element, every CRC accumulator, and every encryption block is exactly one 64-bit word or a compile-time-constant multiple thereof. Eight words are 64 bytes, which is one AVX-512 register or one cache line, and 64 words are 512 bytes.
1.2 64-Bit Kernel Data Protocol — the Twelve Layouts
Every word is big-endian on the wire and uses one of the twelve default layouts. All twelve keep the 4-bit Form ID at bits 60–63. The Form is not enough to tell the layouts apart, so words travel in an [envelope](https://github.com/BioChainAI/SHD-CCP/blob/main/SHD-CCP_Kernel_Ontology/00_Ontology_Core/stream_interop.md), whose header names the Kind:
```
H   Carrier word (layout 7): Form 15 | Frame 1 | Kind | Sequence = segment number | body length in bytes
B   the words, in the layout or layouts of that Kind
T   H ⊕ B₁ ⊕ … ⊕ Bₙ, the column check
```
Where the old fields went:

| Old field | Now |
| :--- | :--- |
| `ZONE[63:56]`, routing | Shard: the first octants of the segment's Address (section 2.2). Stream and GPU lane: the shard record, outside the word. |
| `TYPE[55:48]`, meaning of the payload | The Kind in the header, then the Form in the word. |
| `SEQ[47:32]`, counter | The Carrier's Sequence for the segment; the word's position for the word. |
| `PAYLOAD[31:0]` | The fields of the layout. Up to 60 bits instead of 32. |

What each layout does here:

| # | Layout | Kind | Use in the Fractal Processor |
| ---: | :--- | :--- | :--- |
| 1 | Einstein tile | 9 | Control words: clock step, gate, stream slot and a 32-bit core. |
| 2 | Blackwell word | 3 (2 as a byte stream) | Biochain and codex words. Passed through unchanged. |
| 3 | I Signal | 1 | Trefoil samples and every measured value. |
| 4 | II Address | 1 | The place of a word, a byte or a bit in the cube. |
| 5 | III Meaning | 1 | Passed through unchanged. |
| 6 | IV Memory | 1 | The twelve engine states of a node. |
| 7 | V Carrier | every envelope | The header of a segment. |
| 8 | RFC 01 tile | 9, read as layout 1 | Enters as an Einstein tile. Layout 1 agrees with it on every fixed bit and names the parts of its open payload. |
| 9 | Verse tile | none yet | Refused at ingest until it has a Kind. |
| 10 | Owl codex packet | none yet | Refused at ingest until it has a Kind. |
| 11 | Style word | 10 | Passed through. Order matters: each points at the next word. |
| 12 | Style link | 10 | Passed through. It names words by position, so positions are always those before any turn. |

The legacy Einstein tile (13, Kind 8) is refused. Upgrade it to layout 1 first.

The "South Halo" is bits 52–59, below the Form. Only layouts 1 and 8 have one, and it is a pre-filter, not a cryptographic tag. The Quaternionic Runtime Environment (QRE) spec's reading of bits 56–63 as a resonance tag does not hold for any of the twelve.
1.3 Why Projective
"Projective" means the data stream carries coordinate information that projects a 4D quaternionic manifold onto a 3D observable output. The trefoil knot shape is a projection of a higher-dimensional closed curve. Each 64-bit word is one projected sample.
The fractal processor treats projection as a first-class pipeline primitive: there is no separate "render step." Each compute tier performs one level of the projection — Phase 1 samples the knot curve, Phase 2 folds XYZ into a quaternion in ℍ (the quaternion field), Phase 3 serializes, and Phase 4 checks the three synchronized streams against each other.
1.4 The Abrahamic Cube as the Address Space
The cube of the Abrahamic Cube project has 4 × 4 × 4 = 64 voxels around a core of eight. One word fills it, one bit to a voxel:
```
bit index = 32·oz + 16·oy + 8·ox + 4·vz + 2·vy + vx
            (octant = one byte)    (voxel inside the octant)
```
Octant (ox, oy, oz) is a vertex of the core cube and one of the cube's eight sectors, 2 ± i ± j ± k. The Form occupies the same four voxels in all twelve layouts, in octant 7, which is sector 1.

**One rule at every scale.** Eight words make the next cube up, 64 words the one after. A position in any of them is a string of base-8 digits. Each of the cube's 24 rotations acts on every digit separately and in the same way, so turning a block of 64 words means moving the words and turning each word by the same rule.

**Two kinds of turn.** Keep them apart:

| | Turn the bits | Turn the value |
| :--- | :--- | :--- |
| What moves | The 64 bits, as voxels | What the word describes |
| Layouts | All twelve | 3 Signal, 4 Address, 6 Memory, 10 Owl codex packet. Layout 1 depends on its Form's codec |
| Readable afterwards | No. Turn it back first | Yes, still a valid word |
| Cost | At most 8 masked swaps, 4 for a clock step | Move and negate the fields |

A bit turn keeps even parity, so layouts 2, 11 and 12 can still be checked for damage while turned. A turned word in layouts 1, 2 or 8 always passes as a valid word with other values, so a reader that forgets to turn it back gets no error.

**Clock frames.** Word n of a segment crosses the fabric in frame k = n mod 8. The clock (1 + i)^k gives a quarter turn per step. Steps k and k + 4 turn space alike and differ only in the spinor sign, so on the second sheet (k = 4–7) the frame adds a half turn about the second axis. That flip is a design choice of this plan. It makes all eight frames different and sends each bit to eight different places. The frame follows from the position, so no layout needs a field for it. An Einstein tile that records the step writes `cycle_step` = (k + 7) mod 8, because the field's value c means (1 + i)^(c+1).

The gain is that a stuck wire shows up. If one of 64 wires corrupts some of eight words in a row, the column check T misses this many of the 256 patterns:

| Frames | Missed |
| :--- | ---: |
| None | 127 |
| Clock only | 15 |
| Clock and sheet flip | 0 |

Longer segments can still miss, at a rate that settles near 1 in 256. These counts cover the body words, not H and T.

**Addresses.** An Address word with level L ≤ 16 names a word. Its bytes are the cells at L + 1 and its bits the cells at L + 2, so one layout points at everything from the whole store to a single bit, up to 2⁴⁸ words.

**The fold.** Eight children make one parent. What the parent means depends on the layout:

| Layout | Eight-to-one fold | Exact |
| :--- | :--- | :--- |
| 3 Signal | Sum of the four parts, kept in 64-bit integers | Yes, up to 16 levels. It outgrows a Signal word after one, so write a word only at the end |
| 4 Address | The smallest cell that holds all eight | Yes |
| 7 Carrier | Never folded | |
| All others | XOR, a check that rebuilds one lost word | Yes, as a check |

P₄, the XOR of three words with the same Form (and, for addresses, the same level), is always a valid-looking word in nine layouts, and it breaks the rules of 9, 11 and 12 about a quarter to a third of the time. It means nothing as data in any of them, so P₄ travels in the shard record. It would need its own Kind to travel as a segment.

**Sector words.** The cube's norm-7 tree also has eight directions, but a path there may not undo its last step, so octants cannot be used as its letters: 90% of 18-level paths would cancel somewhere. Number the paths and the sector words in order and match them by number. An 18-level address then needs 20 letters, and its certificate is one integer quaternion of norm 7²⁰.
---
Part II — Architecture
2.1 Layer Stack
```
╔══════════════════════════════════════════════════════════╗
║  INGEST LAYER          gRPC / WebSocket / 10GbE XGMII   ║
║  64B/66B decode, envelope open, Kind gives the layout     ║
╠══════════════════════════════════════════════════════════╣
║  QRE VALIDATION LAYER  Rust daemon, layout rules + T     ║
║  Whole segment admitted or refused                        ║
╠══════════════════════════════════════════════════════════╣
║  CUBE LAYER            Address placement, clock frames    ║
║  8 words = one 64-byte block, masked swaps                ║
╠══════════════════════════════════════════════════════════╣
║  FRACTAL SCHEDULER     C# / .NET 8, Parallel.For          ║
║  Shard partitioner, worker assignment, WAL writer          ║
╠══════════════════════════════════════════════════════════╣
║  COMPUTE TIER — TREFOIL SAMPLER   (Phase 1)              ║
║  SIMD AVX2/AVX-512: cos(t), sin(t), sin(2t) in parallel  ║
╠══════════════════════════════════════════════════════════╣
║  COMPUTE TIER — QUATERNION PACKER  (Phase 2)             ║
║  XYZ → unit direction → Signal word (layout 3)            ║
╠══════════════════════════════════════════════════════════╣
║  COMPUTE TIER — CRC32 SERIALIZER  (Phase 3)              ║
║  CRC tree-fold, big-endian pack, stream merge            ║
╠══════════════════════════════════════════════════════════╣
║  CHECK LANE  (Phase 4)                                   ║
║  P₄ = P₁ ⊕ P₂ ⊕ P₃(t+φ)  rebuilds one lost stream        ║
╠══════════════════════════════════════════════════════════╣
║  CRYPTO / STEGO LAYER  AES-256-GCM, ChaCha20, 3 stego   ║
║  HKDF-SHA512 per session, parallel stego channels         ║
╠══════════════════════════════════════════════════════════╣
║  EGRESS / TRANSPORT    10GbE, RDMA, gRPC bidirectional   ║
║  Packet reassembly, CRC verify, WAL replay               ║
╠══════════════════════════════════════════════════════════╣
║  OBSERVABILITY         InfluxDB, JSON WAL, p99 dashboard ║
╚══════════════════════════════════════════════════════════╝
```
2.2 Fractal Topology — Self-Similar Recursion
The topology is identical at three scales:
Scale 0 — Single Core (baseline)
1 Trefoil Sampler thread
1 Quaternion Packer thread
1 CRC Serializer thread
Ring buffer connecting all three
Throughput: ~360 pts / 0.5 ms (scalar)
Scale 1 — Node (8–64 cores)
K Trefoil Sampler workers (1 per core)
K Quaternion Packer workers
1 Scheduler + 1 Merger
Shared WAL
Throughput: K × Scale 0
Scale 2 — Cluster (N nodes)
M Scale-1 nodes behind a Scheduler Node
Object store sink (MinIO/S3)
gRPC ingest bus
Throughput: M × Scale 1
Each scale exposes identical gRPC endpoints and emits identical metrics schema. The Scheduler is the only non-fractal element — it has global visibility but zero compute responsibility.
Work is split by the cube, not by a hash. A shard is one cell of the octree: the first s octants of an Address pick one of 8^s shards, and a worker's cores take the next octants. A sample's place is its number in the stream written in base 8, one octant per digit, so neighbours in the stream stay close in the cube. The same Address prefix therefore names a node, a core, a 64-byte block and a word.
2.3 QRE Integration — Segment Validation Path
The QRE daemon intercepts allocation at the framework level (C# `IMemoryOwner<T>`, Rust `GlobalAlloc`). It checks a segment at a time:
```
SEGMENT → HEADER: Form 15, Frame 1, a registered Kind that has a default layout
        → TURN BACK: word n by frame n mod 8
        → COLUMN CHECK: H ⊕ B₁ ⊕ … ⊕ Bₙ = T   (Kind 10 and Kind 3 also repair one flipped bit)
        → EVERY WORD: the rules of its layout
        → ALL PASS?  → ADMIT to approved ring buffer
        → ANY FAIL   → refuse the whole segment, return ResonanceError
```
Revision 1.0 zeroed a refused word. That is unsafe: the zero word is valid in layouts 1, 2, 3, 8, 10 and 11, so a refused word would come out as a real zero.

These checks find damage, not attackers. Anyone can write a word that passes. Authentication is the job of the AES-GCM layer.

The approved ring buffer feeds the workers directly. The target is < 5 ns per word; it has not been measured.
For GPU offload paths, the QRE runs these checks on the host CPU before the DMA transfer to VRAM, following the architecture described in the QRE v1.5 spec (Section 2, GPU execution flow).
---
Part III — Implementation
3.1 Phase 1 — Vertical SIMD Scale (Weeks 1–4)
Goal: Get single-node throughput to 10,000 shapes/second.
3.1.1 Vectorized Trefoil Sampler (C#)
```csharp
// src/QuaternionKnot.cs — SIMD-vectorized knot sampler
using System.Runtime.Intrinsics;
using System.Runtime.Intrinsics.X86;

public static class VectorizedKnotSampler
{
    // Process 8 t-values simultaneously using AVX2 (256-bit SIMD)
    // Input:  t[] — array of parameter values in [0, 2π)
    // Output: xyz[] — interleaved x,y,z coordinates, length = t.Length × 3
    public static unsafe void SampleBatch(
        ReadOnlySpan<float> t,
        Span<float> xyz,
        int count)
    {
        // Align to 8-wide AVX2 float vectors
        int vectorWidth = Vector256<float>.Count; // 8 floats
        int vectorCount = count / vectorWidth;

        fixed (float* tPtr = t, xyzPtr = xyz)
        {
            for (int i = 0; i < vectorCount; i++)
            {
                var tVec = Avx.LoadVector256(tPtr + i * vectorWidth);

                // x = sin(t) + 2·sin(2t)
                var sin_t   = SimdMath.Sin256(tVec);
                var sin_2t  = SimdMath.Sin256(Avx.Multiply(tVec, Vector256.Create(2f)));
                var x = Avx.Add(sin_t, Avx.Multiply(Vector256.Create(2f), sin_2t));

                // y = cos(t) - 2·cos(2t)
                var cos_t   = SimdMath.Cos256(tVec);
                var cos_2t  = SimdMath.Cos256(Avx.Multiply(tVec, Vector256.Create(2f)));
                var y = Avx.Subtract(cos_t, Avx.Multiply(Vector256.Create(2f), cos_2t));

                // z = -sin(3t)
                var sin_3t  = SimdMath.Sin256(Avx.Multiply(tVec, Vector256.Create(3f)));
                var z = Avx.Negate(sin_3t);

                // Scatter to interleaved xyz output
                // (in practice: deinterleave into SoA layout for packer)
                for (int j = 0; j < vectorWidth; j++)
                {
                    int baseIdx = (i * vectorWidth + j) * 3;
                    xyzPtr[baseIdx + 0] = x.GetElement(j);
                    xyzPtr[baseIdx + 1] = y.GetElement(j);
                    xyzPtr[baseIdx + 2] = z.GetElement(j);
                }
            }
            // Scalar tail
            SampleScalarTail(t, xyz, vectorCount * vectorWidth, count);
        }
    }
}
```
Throughput target: 200 ns/pt → 5 M pts/s on a single core.
3.1.2 Signal Packer
Revision 1.0 put three 16-bit parts in a 32-bit payload, which cannot fit. A sample is now a Signal word (layout 3): a pure quaternion stored doubled, in four signed 15-bit fields that must be all even or all odd.
```csharp
// src/ShapeToBitstreamConverter.cs — one trefoil point to one Signal word
public static ulong PackSignal(double x, double y, double z)
{
    double r = Math.Sqrt(x * x + y * y + z * z);          // 1 ≤ r ≤ 3 on the trefoil, never 0
    long Part(double c) => 2 * (long)Math.Round(8191 * c / r, MidpointRounding.AwayFromZero);
    ulong Bits(long v) => (ulong)v & 0x7FFF;               // 15-bit two's complement
    // Form 1 | a_w = 0 | b_i = x | c_j = y | d_k = z
    return (1UL << 60) | (Bits(Part(x)) << 30) | (Bits(Part(y)) << 15) | Bits(Part(z));
}
```
The word holds the direction only. The length r is recomputed from t, which follows from the sample's position. The largest error over 20,000 samples is 6.2 × 10⁻⁵ per coordinate, inside the 10⁻⁴ round-trip limit. The unit length moves by up to 10⁻⁴ when rounded, so the 10⁻⁶ rule applies before packing, not after.
3.1.3 CRC32 Tree-Fold (Option B from CONCEPT_SCALING_COMPUTING_POWER.md)
```csharp
// src/BitstreamSerializer.cs — CRC tree fold
// Each shard worker produces (partial_bitstream, crc_of_partial)
// Root combines: crc_root = Crc32.Combine(parts[0].crc, parts[1].crc, parts[1].len) ...

public static uint FoldCrcTree(
    ReadOnlySpan<(byte[] data, uint crc, int length)> shards)
{
    // Parallel reduce: O(log K) depth
    var queue = new Queue<(uint crc, long totalLen)>(
        shards.ToArray().Select(s => (s.crc, (long)s.length)));

    while (queue.Count > 1)
    {
        var (c1, l1) = queue.Dequeue();
        var (c2, l2) = queue.Dequeue();
        uint combined = Crc32.Combine(c1, c2, l2);
        queue.Enqueue((combined, l1 + l2));
    }
    return queue.Dequeue().crc;
}
```
3.1.4 Parallel.For Shape Batch Loop
```csharp
// examples/Program.cs — parallel shape batch
public static async Task ProcessBatchAsync(
    IEnumerable<ShapeRequest> requests,
    ShdCcpProtocol protocol)
{
    var results = new ConcurrentDictionary<Guid, BitstreamResult>();

    await Parallel.ForEachAsync(
        requests,
        new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount },
        async (req, ct) =>
        {
            var shape = new TrefoilKnotGenerator().Generate(resolution: req.Resolution);
            var bitstream = await protocol.ConvertAsync(shape, ct);
            results[req.Id] = bitstream;
        });

    return results.Values.ToArray();
}
```
Phase 1 deliverables:
`src/QuaternionKnot.cs` — SIMD sampler
`src/BitstreamSerializer.cs` — CRC tree fold
`src/ShapeToBitstreamConverter.cs` — Signal packer
`src/CubeKernel.cs` — placement, clock frames and folds, ported from `cube-kernel.mjs` and tested against it
`examples/Program.cs` — parallel batch driver
`Benchmark.cs` — Phase 1 vs Phase 2 comparison harness
---
3.2 Phase 2 — Horizontal Worker Nodes (Weeks 5–10)
Goal: Cluster of N stateless workers, WAL-backed, gRPC ingest.
3.2.1 WorkerNode (gRPC service)
```csharp
// devlab/WorkerNode.cs
public class WorkerNodeService : ShdCcpWorker.ShdCcpWorkerBase
{
    private readonly ShdCcpProtocol _protocol;
    private readonly MetricsCollector _metrics;

    // RPC: ProcessShard(ShardRequest) → ShardResult
    public override async Task<ShardResult> ProcessShard(
        ShardRequest request,
        ServerCallContext context)
    {
        using var activity = Activity.StartActivity("ProcessShard");

        // 1. Check every segment of the shard (section 2.3)
        if (!QreValidator.ValidateSegments(request.Words))
            throw new RpcException(new Status(StatusCode.InvalidArgument, "ResonanceError"));

        // 2. Sample trefoil knot for this t-slice
        var tParams = GenerateTParams(request.TStart, request.TEnd, request.Resolution);
        var xyz = new float[tParams.Length * 3];
        VectorizedKnotSampler.SampleBatch(tParams, xyz, tParams.Length);

        // 3. Pack Signal words
        var words = new ulong[tParams.Length];
        for (int i = 0; i < words.Length; i++)
            words[i] = PackSignal(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]);

        // 4. CRC + serialize
        var (bitstream, crc) = BitstreamSerializer.SerializeWithCrc(words);

        _metrics.RecordShardComplete(request.ShardId, tParams.Length);

        return new ShardResult
        {
            ShardId   = request.ShardId,
            Bitstream = ByteString.CopyFrom(bitstream),
            Crc       = crc
        };
    }
}
```
3.2.2 Scheduler (gRPC + REST ingest)
```csharp
// devlab/cli/Scheduler.cs
public class FractalScheduler
{
    private readonly Channel<ShapeRequest> _workQueue;
    private readonly IReadOnlyList<WorkerChannel> _workers;
    private readonly WalWriter _wal;

    public async Task DispatchBatchAsync(
        IEnumerable<ShapeRequest> batch,
        CancellationToken ct)
    {
        // One shard per octree cell: 8^s shards, named by the first s octants of the Address
        var shards = PartitionByOctant(batch, depth: ShardDepth);

        // WAL: log intent before dispatch
        await _wal.WriteIntentAsync(shards, ct);

        // Dispatch to workers (cell number % workers: the same cell always goes to the same worker)
        var tasks = shards.Select((shard, i) =>
            _workers[(int)(shard.Cell % (uint)_workers.Count)]
                .Client.ProcessShardAsync(shard, cancellationToken: ct)
                .ResponseAsync);

        // Collect results
        var results = await Task.WhenAll(tasks);

        // CRC tree-fold across shards
        uint rootCrc = FoldCrcTree(results.Select(r => (r.Bitstream.ToByteArray(), r.Crc, r.Bitstream.Length)).ToArray().AsSpan());

        // WAL: commit
        await _wal.WriteCommitAsync(rootCrc, ct);

        // Sink to object store
        await _objectStore.PutAsync($"shapes/{batch.First().BatchId}", MergeShards(results), ct);
    }
}
```
3.2.3 WAL Writer
```csharp
// devlab/cli/WalWriter.cs
// Write-Ahead Log: JSON lines, fsync per entry
// Schema: {"type":"intent","shards":[...],"ts":...}
//         {"type":"commit","root_crc":...,"ts":...}
//         {"type":"abort","error":...,"ts":...}

public class WalWriter : IAsyncDisposable
{
    private readonly FileStream _stream;
    private readonly SemaphoreSlim _lock = new(1, 1);

    public async Task WriteIntentAsync(IEnumerable<ShardDescriptor> shards, CancellationToken ct)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var entry = JsonSerializer.SerializeToUtf8Bytes(new
            {
                type = "intent",
                shards = shards.Select(s => new { s.Id, s.TStart, s.TEnd, s.Resolution }),
                ts = DateTimeOffset.UtcNow
            });
            await _stream.WriteAsync(entry, ct);
            await _stream.WriteAsync(new byte[] { (byte)'\n' }, ct);
            await _stream.FlushAsync(ct); // fsync before network dispatch
        }
        finally { _lock.Release(); }
    }
}
```
3.2.4 Kubernetes / Docker Sidecar Deployment
```yaml
# k8s/worker-deployment.yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: shdccp-worker
spec:
  selector:
    matchLabels: { app: shdccp-worker }
  template:
    metadata:
      labels: { app: shdccp-worker }
    spec:
      containers:
        - name: worker
          image: shdccp/worker:latest
          env:
            - name: QRE_DAEMON_ADDR
              value: "localhost:7777"
          resources:
            requests: { cpu: "2", memory: "1Gi" }
            limits:   { cpu: "4", memory: "2Gi" }
          ports:
            - containerPort: 5050  # gRPC worker RPC
            - containerPort: 9090  # Prometheus metrics
        - name: qre-sidecar          # QRE Rust daemon as sidecar
          image: qre/daemon:latest
          securityContext: { capabilities: { add: ["IPC_LOCK"] } }
          volumeMounts:
            - name: qre-tee-enclave
              mountPath: /dev/sgx
      volumes:
        - name: qre-tee-enclave
          hostPath: { path: /dev/sgx, type: CharDevice }
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shdccp-scheduler
spec:
  replicas: 1
  template:
    spec:
      containers:
        - name: scheduler
          image: shdccp/scheduler:latest
          env:
            - name: WORKER_ENDPOINTS
              value: "shdccp-worker:5050"
            - name: WAL_PATH
              value: "/data/wal"
          volumeMounts:
            - name: wal-volume
              mountPath: /data/wal
      volumes:
        - name: wal-volume
          persistentVolumeClaim: { claimName: wal-pvc }
```
---
3.3 Phase 3 — GPU Offload (Weeks 11–16)
Goal: 10,000× throughput on trefoil sampling via CUDA/WebGPU; AES-NI harness.
3.3.1 CUDA Trefoil Sampler
```cuda
// gpu/trefoil_sampler.cu
__global__ void SampleKnotKernel(
    const float* __restrict__ tParams,   // [N] parameter values
    float* __restrict__       xyz,        // [N×3] output
    int N)
{
    int idx = blockIdx.x * blockDim.x + threadIdx.x;
    if (idx >= N) return;

    float t = tParams[idx];

    float sinT  = sinf(t);
    float cosT  = cosf(t);
    float sin2T = sinf(2.0f * t);
    float cos2T = cosf(2.0f * t);
    float sin3T = sinf(3.0f * t);

    xyz[idx * 3 + 0] = sinT + 2.0f * sin2T;   // x
    xyz[idx * 3 + 1] = cosT - 2.0f * cos2T;   // y
    xyz[idx * 3 + 2] = -sin3T;                // z
}

// Host launcher: processes 1M points in ~200 µs on V100
void LaunchSampler(float* d_t, float* d_xyz, int N, cudaStream_t stream)
{
    int blockSize = 256;
    int gridSize  = (N + blockSize - 1) / blockSize;
    SampleKnotKernel<<<gridSize, blockSize, 0, stream>>>(d_t, d_xyz, N);
}
```
3.3.2 AES-NI Harness (C#)
```csharp
// src/AesNiEncryptor.cs — AES-NI via System.Runtime.Intrinsics
using System.Runtime.Intrinsics.X86;
using System.Security.Cryptography;

public class AesNiEncryptor
{
    // AES-256-GCM with AES-NI acceleration
    // Achieves ~5 GB/s throughput on modern x64 CPUs
    public void EncryptBlock(ReadOnlySpan<byte> key, ReadOnlySpan<byte> iv,
                             ReadOnlySpan<byte> plaintext, Span<byte> ciphertext,
                             Span<byte> tag)
    {
        using var aes = new AesGcm(key, AesGcm.TagByteSizes.MaxSize);
        aes.Encrypt(iv, plaintext, ciphertext, tag);
    }

    // Batch: encrypt N 16-byte blocks in parallel using Parallel.For
    public void EncryptBatch(ReadOnlySpan<byte> key,
                              ReadOnlySpan<byte[]> blocks,
                              Span<byte[]> ciphertexts,
                              Span<byte[]> tags)
    {
        Parallel.For(0, blocks.Length, i =>
        {
            var iv = GenerateNonce(i);
            EncryptBlock(key, iv, blocks[i], ciphertexts[i], tags[i]);
        });
    }
}
```
3.3.3 WebGPU Visualizer (TypeScript)
```typescript
// devlab/webgpu/visualizer.ts — WebGPU trefoil knot renderer
const SHADER = `
@group(0) @binding(0) var<storage, read_write> xyz: array<f32>;

@compute @workgroup_size(64)
fn sample_knot(@builtin(global_invocation_id) id: vec3<u32>) {
    let idx = id.x;
    let t = f32(idx) * (2.0 * 3.14159265358979) / f32(arrayLength(&xyz) / 3u);

    xyz[idx * 3u + 0u] = sin(t) + 2.0 * sin(2.0 * t);
    xyz[idx * 3u + 1u] = cos(t) - 2.0 * cos(2.0 * t);
    xyz[idx * 3u + 2u] = -sin(3.0 * t);
}
`;

async function runWebGPU(N: number): Promise<Float32Array> {
    const adapter = await navigator.gpu.requestAdapter();
    const device  = await adapter.requestDevice();

    const xyzBuffer = device.createBuffer({
        size: N * 3 * 4,  // N × 3 floats × 4 bytes
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });

    const pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: {
            module: device.createShaderModule({ code: SHADER }),
            entryPoint: 'sample_knot',
        },
    });

    const commandEncoder = device.createCommandEncoder();
    const passEncoder = commandEncoder.beginComputePass();
    passEncoder.setPipeline(pipeline);
    passEncoder.setBindGroup(0, device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: xyzBuffer } }],
    }));
    passEncoder.dispatchWorkgroups(Math.ceil(N / 64));
    passEncoder.end();
    device.queue.submit([commandEncoder.finish()]);

    // Read back results
    const readBuffer = device.createBuffer({ size: N * 3 * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const ce2 = device.createCommandEncoder();
    ce2.copyBufferToBuffer(xyzBuffer, 0, readBuffer, 0, N * 3 * 4);
    device.queue.submit([ce2.finish()]);
    await readBuffer.mapAsync(GPUMapMode.READ);
    return new Float32Array(readBuffer.getMappedRange());
}
```
---
3.4 QRE Daemon — Rust Implementation
```rust
// qre/src/main.rs — segment validator (section 2.3)
const FORM_CARRIER: u64 = 15;

pub enum ResonanceError {
    NotAHeader,
    Kind(u16),
    Length,
    ColumnCheck(u64),
    Word { index: usize, reason: &'static str },
}

/// Checks one segment H, B1..Bn, T whose words are already turned back.
/// `word_rule` applies the rules of the word's layout: Some(reason) when it breaks one.
pub fn validate_segment<'a>(
    seg: &'a [u64],
    word_rule: impl Fn(u16, u64) -> Option<&'static str>,
) -> Result<&'a [u64], ResonanceError> {
    let (&h, rest) = seg.split_first().ok_or(ResonanceError::Length)?;
    if h >> 60 != FORM_CARRIER || (h >> 58) & 3 != 1 {
        return Err(ResonanceError::NotAHeader);
    }
    let kind = ((h >> 48) & 0x3FF) as u16;
    // Kinds of words with a default layout. 2 and 4 hold bytes and go to their own readers; 8 is legacy.
    if !matches!(kind, 1 | 3 | 9 | 10) {
        return Err(ResonanceError::Kind(kind));
    }
    let bytes = (h & 0xFFFF_FFFF) as usize;
    let (&t, body) = rest.split_last().ok_or(ResonanceError::Length)?;
    if bytes % 8 != 0 || body.len() != bytes / 8 {
        return Err(ResonanceError::Length);
    }
    let syndrome = body.iter().fold(h ^ t, |a, w| a ^ w);
    if syndrome != 0 {
        return Err(ResonanceError::ColumnCheck(syndrome)); // Kinds 3 and 10: try the one-bit repair first
    }
    for (index, &w) in body.iter().enumerate() {
        if let Some(reason) = word_rule(kind, w) {
            return Err(ResonanceError::Word { index, reason });
        }
    }
    Ok(body)
}
```
The caller turns the words back first and copies the body to the approved buffer only on `Ok`. The rules for each layout are the ones in `cube-kernel.mjs`.
---
Part IV — Protocol Invariants (Must Not Change)
These SHD-CCP safety invariants from `AGENTS.md` must be upheld at every layer:
`shape.IsValid()` — geometric validation before any compute
`|q| = 1.0 ± 1e-6` — before a sample is packed. After packing, the integer length is within 1.1e-4 of 1
CRC32 on every bitstream shard — never disabled even in GPU fast path
Round-trip error < 1e-4 — validated in Phase 3 merge step
Three streams stay length-synchronized — invariant checked by Scheduler before dispatch
The fractal architecture adds these invariants:
Every word uses one of the twelve default layouts, and its Kind is declared in the header. Nothing guesses a layout from the bits
A turned word is turned back before anything reads a field
Positions in style links and in the Carrier are those before any turn
A refused segment is dropped whole, never zeroed
CRC tree-fold root matches naive full-stream CRC — validated in Phase 1 benchmark
---
Part V — Observability
5.1 Metrics Schema (InfluxDB)
```
measurement: shdccp_worker
  tags:    worker_id, shard_id, phase
  fields:
    points_per_batch     (int)
    batch_duration_ms    (float)
    crc_error_count      (int)
    quat_norm_mean       (float, target 1.0)
    quat_norm_stddev     (float, target < 1e-6, before packing)
    round_trip_error_p99 (float, threshold < 1e-4)

measurement: qre_daemon
  tags:    node_id
  fields:
    segments_admitted_sec (int)
    segments_refused_sec  (int, by kind and reason)
    bits_repaired_sec     (int, Kinds 3 and 10)
    resonance_error_rate (float, alert if > 0.001)
    validate_latency_ns  (float, target < 5)

measurement: revproto_worker
  tags:    session_id, channel
  fields:
    bytes_encrypted_sec  (int)
    gcm_tag_failures     (int, alert if > 0)
    hkdf_duration_ms     (float)
    stego_latency_ms     (float per channel)
```
5.2 Latency Budget (p99 targets from AGENTS.md)
Layer	Target p99	Alert threshold
QRE segment validation	< 5 ns / word	> 50 ns
Trefoil sampling (SIMD)	< 200 ns / pt	> 1 µs
Quaternion normalization	< 100 ns / pt	> 500 ns
CRC32 accumulation	< 50 ns / word	> 200 ns
Round-trip full shard (360 pts)	< 0.1 ms	> 0.5 ms
Worker gRPC round-trip	< 1 ms	> 5 ms
AES-256-GCM encrypt (1 MB)	< 0.2 ms	> 1 ms
---
Part VI — Failure Modes and Mitigations
Failure	Detection	Mitigation
Quaternion norm drift	quat_norm_stddev > 1e-6 before packing	Re-normalize before packing. Merges add integers and do not drift
CRC mismatch on reassembly	Root CRC ≠ naive CRC	Tree-fold CRC design eliminates stale bytes; fail-stop on any mismatch
Worker death mid-stream	gRPC DeadlineExceeded	WAL replay: Scheduler re-enqueues partial shard to next healthy worker
QRE enclave bypass attempt	TEE attestation failure	Network refuses to serve Biochain data; poison-pill the shard
GCM auth tag failure	gcm_tag_failures > 0	Hard fail; never decrypt without valid tag; rotate HKDF session key
Refused segments	resonance_error_rate > 0.1%	Look at the reason: an unregistered Kind, a failed column check or a layout rule
Stuck wire	Column check fails on segments from one link	The clock frames spread the wire over eight columns; replay the segment and retire the link
Turned word read as data	None in layouts 1, 2 and 8	Turn back inside the validator, before the ring buffer
GPU OOM on large batch	CUDA cudaErrorMemoryAllocation	Chunk to N/4, retry; fall back to SIMD CPU path transparently
---
Part VII — Roadmap Summary
Phase	Weeks	Key Deliverables	Throughput Target
1 — SIMD vertical	1–4	Vectorized sampler, Signal packer, cube kernel, CRC tree, Parallel.For loop	10,000 shapes/s on 4 cores
2 — Horizontal workers	5–10	WorkerNode, Scheduler by octree cell, envelopes, WAL, gRPC, K8s deploy	10,000 shapes/s × N nodes
3 — GPU offload	11–16	CUDA sampler, AES-NI harness, WebGPU visualizer	1 M pts/ms on V100
4 — QRE hardening	17–20	Rust segment validator, TEE enclave, AVX-512 frames	< 5 ns/word validation
5 — Production	21–24	Full observability, chaos tests, runbooks	p99 < 0.5 ms end-to-end
---
Part VIII — What Changed in Revision 2.0

| Revision 1.0 | Problem | Revision 2.0 |
| :--- | :--- | :--- |
| ZONE / TYPE / SEQ / PAYLOAD word | Matches none of the twelve layouts; its first byte would be read as a Form | The twelve layouts, in envelopes |
| Three 16-bit parts in a 32-bit payload | 48 bits do not fit in 32 | Signal word |
| Unit length within 1e-6 at every step | No 15-bit rounding can keep it | Checked before packing |
| Refused words set to zero | Zero is a valid word in six layouts | The segment is refused whole |
| P₄ rebuilds a manifold | XOR of three words is a check, not a value | P₄ rebuilds one lost stream |
| `HashCode.Combine` picks the worker | .NET seeds it anew in each process, so affinity is lost on restart | The octree cell picks the worker |

Still open:
- Layouts 9 and 10 need a registered Kind before they can enter. Layout 8 does not: it travels under Kind 9.
- A P₄ lane needs a Kind of its own to travel as a segment.
- FractalOS-runtime's `biochain_job` has no field for the Kind or layout, so a backend cannot tell which of the twelve it was given.
- Which engine sits on which edge of the cube, and the Memory parity groups, are RFC 04's to decide. The cube offers three sets of four parallel edges.
- No throughput or latency figure in this plan has been measured.
---
This document is an implementation blueprint grounded in the SHD-CCP protocol specification, QRE Architectural Design Document v1.5, and CONCEPT_SCALING_COMPUTING_POWER.md. All invariants from AGENTS.md remain in force. Validate against existing test suite before promoting any phase to production.
