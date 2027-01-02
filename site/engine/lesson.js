/* Learning Hub interactive lessons: shared engine.
 * A lesson page declares <meta name="lh-module" content="p01"> and loads this file. The engine adds:
 * top bar + XP, section rail, step-by-step derivations, simulation helpers (LH.*), auto-checked
 * the problem set (multiple choice: core, hard, advanced; 80% completes the module),
 * Progress lives in localStorage ('lh.lessons'), shared with the app.
 */
(function () {
  'use strict';
  const SCRIPT = document.currentScript;
  const ROOT = SCRIPT ? SCRIPT.src.replace(/engine\/lesson\.js(\?.*)?$/, '') : '../';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const h = (tag, attrs = {}, html) => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; };

  // ---------------------------------------------------------------- course registry
  // Classical mechanics path: 20 maths modules (m01–m20) + 16 physics modules (p01–p16).
  const M = (id, n, kind, course, t, path, pre, stage, ready) => ({ id, n, kind, course, t, path, pre, stage, ready: !!ready });
  const MA = '02-mathematics/', PH = '03-physics/classical-mechanics/';
  const COURSE = [
    M('m01', 1, 'maths', 'MA-106', 'Functions, exponentials & logarithms', MA + 'ma-106-classical-algebra/01-functions.html', [], 1, true),
    M('m02', 2, 'maths', 'MA-106', 'Trigonometry & polar coordinates', MA + 'ma-106-classical-algebra/02-trigonometry-polar.html', ['m01'], 1, true),
    M('m04', 4, 'maths', 'MA-105', 'Limits & continuity', MA + 'ma-105-calculus/04-limits.html', ['m01'], 1, true),
    M('m05', 5, 'maths', 'MA-105', 'Derivatives', MA + 'ma-105-calculus/05-derivatives.html', ['m04'], 1, true),
    M('m08', 8, 'maths', 'MA-104', 'Vectors, dot & cross products', MA + 'ma-104-linear-algebra/08-vectors.html', ['m02'], 1, true),
    M('p01', 1, 'physics', 'PH-101', 'Velocity, acceleration & reference frames', PH + '01-kinematics.html', ['m02', 'm05', 'm08'], 1, true),
    M('p17', 2, 'physics', 'PH-101', 'Projectiles & circular motion', PH + '01b-projectiles-circles.html', ['p01'], 1, true),
    M('m15', 15, 'maths', 'MA-110', 'First-order ODEs', MA + 'ma-110-odes/15-first-order-odes.html', ['m05', 'm06'], 1, true),
    M('p02', 3, 'physics', 'PH-101', "Newton's laws: forces, ropes & slopes", PH + '02-newtons-laws.html', ['p17'], 1, true),
    M('p18', 4, 'physics', 'PH-101', 'Friction & air resistance', PH + '02b-friction-drag.html', ['p02', 'm15'], 1, true),
    M('m03', 3, 'maths', 'MA-106', 'Complex numbers & phasors', MA + 'ma-106-classical-algebra/03-complex-numbers.html', ['m02'], 2, true),
    M('m06', 6, 'maths', 'MA-105', 'Integrals & the fundamental theorem', MA + 'ma-105-calculus/06-integrals.html', ['m05'], 2, true),
    M('m07', 7, 'maths', 'MA-105', 'Taylor series & approximation', MA + 'ma-105-calculus/07-taylor-series.html', ['m06'], 2, true),
    M('m11', 11, 'maths', 'MA-109', 'Partial derivatives & gradients', MA + 'ma-109-vector-calculus/11-partial-derivatives.html', ['m05', 'm08'], 2, true),
    M('m13', 13, 'maths', 'MA-109', 'Vector fields, line integrals & curl', MA + 'ma-109-vector-calculus/13-vector-fields.html', ['m11', 'm06'], 2, true),
    M('m16', 16, 'maths', 'MA-110', 'Second-order linear ODEs', MA + 'ma-110-odes/16-second-order-odes.html', ['m15', 'm03'], 2, true),
    M('p03', 5, 'physics', 'PH-101', 'Work, energy & power', PH + '03-energy.html', ['p18', 'm06', 'm13'], 2, true),
    M('p19', 6, 'physics', 'PH-101', 'Potential energy curves', PH + '03b-potential-curves.html', ['p03', 'm07', 'm11'], 2, true),
    M('p04', 7, 'physics', 'PH-101', 'Momentum, collisions & rockets', PH + '04-momentum.html', ['p03', 'm06'], 2, true),
    M('p05', 8, 'physics', 'PH-101', 'Torque, rotation & rolling', PH + '05-rotation.html', ['p04', 'm08'], 2, true),
    M('p20', 9, 'physics', 'PH-101', 'Angular momentum & gyroscopes', PH + '05b-angular-momentum.html', ['p05'], 2, true),
    M('p06', 10, 'physics', 'PH-101', 'Free oscillations', PH + '06-oscillations.html', ['p19', 'm03', 'm16'], 2, true),
    M('p21', 11, 'physics', 'PH-101', 'Damping & resonance', PH + '06b-resonance.html', ['p06'], 2, true),
    M('m09', 9, 'maths', 'MA-104', 'Matrices, determinants & rotations', MA + 'ma-104-linear-algebra/09-matrices.html', ['m08'], 3, true),
    M('m10', 10, 'maths', 'MA-104', 'Eigenvalues & the spectral theorem', MA + 'ma-104-linear-algebra/10-eigenvalues.html', ['m09'], 3, true),
    M('m12', 12, 'maths', 'MA-109', 'Multiple integrals & Jacobians', MA + 'ma-109-vector-calculus/12-multiple-integrals.html', ['m06', 'm11'], 3, true),
    M('m14', 14, 'maths', 'MA-109', 'Divergence & Stokes; curvilinear coordinates', MA + 'ma-109-vector-calculus/14-divergence-stokes.html', ['m13', 'm12'], 3, true),
    M('p07', 12, 'physics', 'PH-101', 'Gravity & orbits', PH + '07-central-forces.html', ['p19', 'p20', 'm14'], 3, true),
    M('p22', 13, 'physics', 'PH-101', 'Spaceflight & precession', PH + '07b-spaceflight.html', ['p07'], 3, true),
    M('p08', 14, 'physics', 'PH-101', 'Rotating frames: centrifugal & Coriolis forces', PH + '08-rotating-frames.html', ['p17', 'p20', 'm09'], 3, true),
    M('p23', 15, 'physics', 'PH-101', 'Tides & winds', PH + '08b-tides-winds.html', ['p08', 'p07'], 3, true),
    M('p09', 16, 'physics', 'PH-102', 'Rigid bodies: the inertia tensor', PH + '09-rigid-bodies.html', ['p20', 'm09', 'm10', 'm12'], 3, true),
    M('p24', 17, 'physics', 'PH-102', 'Tops & tumbling bodies', PH + '09b-tops.html', ['p09'], 3, true),
    M('m17', 17, 'maths', 'MA-110', 'Systems of ODEs & phase plane', MA + 'ma-110-odes/17-systems-phase-plane.html', ['m16', 'm10'], 4, true),
    M('m18', 18, 'maths', 'MA-110', 'Numerical methods & symplectic integrators', MA + 'ma-110-odes/18-numerical-methods.html', ['m16'], 4, true),
    M('m19', 19, 'maths', 'MA-111', 'Calculus of variations & Legendre transform', MA + 'ma-111-methods/19-calculus-of-variations.html', ['m11', 'm06'], 4, true),
    M('m20', 20, 'maths', 'MA-111', 'Fourier series', MA + 'ma-111-methods/20-fourier-series.html', ['m06', 'm03'], 4, true),
    M('p10', 18, 'physics', 'PH-102', 'The principle of least action', PH + '10-lagrangian.html', ['p19', 'm19'], 4, true),
    M('p25', 19, 'physics', 'PH-102', 'Lagrangian mechanics in practice', PH + '10b-lagrangian-practice.html', ['p10'], 4, true),
    M('p11', 20, 'physics', 'PH-102', "Symmetry & Noether's theorem", PH + '11-noether.html', ['p25'], 4, true),
    M('p12', 21, 'physics', 'PH-102', 'Hamiltonian mechanics & phase space', PH + '12-hamiltonian.html', ['p11', 'm18', 'm19'], 4, true),
    M('p13', 22, 'physics', 'PH-102', 'Hamilton–Jacobi theory & action–angle variables', PH + '13-hamilton-jacobi.html', ['p12'], 4, true),
    M('p14', 23, 'physics', 'PH-102', 'Small oscillations & normal modes', PH + '14-normal-modes.html', ['p25', 'm10', 'm17'], 4, true),
    M('p15', 24, 'physics', 'PH-102', 'Chaos: sensitivity & period doubling', PH + '15-chaos.html', ['p12', 'm17'], 4, true),
    M('p26', 25, 'physics', 'PH-102', 'Strange attractors & chaos without friction', PH + '15b-attractors-kam.html', ['p15'], 4, true),
    M('p16', 26, 'physics', 'PH-102', 'Capstone: waves & a solar-system simulator', PH + '16-capstone.html', ['p14', 'm18', 'm20'], 4, true),
  ];
  /* CS-PATHS:BEGIN (generated by scripts/cs-plan/gen.py) */
  const CS_PATHS = {"cf": {"title": "Computer Foundations", "short": "Foundations", "stages": {"1": ["Logic, processors & memory", "Bits and gates, how a CPU executes instructions, and why the memory hierarchy dominates performance."], "2": ["Operating system & I/O", "Virtual memory, storage devices, file systems and the network stack."]}}, "da": {"title": "Data Structures & Algorithms", "short": "DSA", "stages": {"1": ["Foundations", "Complexity, recursion, sorting and the linear-scan patterns behind most interview problems."], "2": ["Trees & specialised structures", "Balanced trees, strings, range queries, and the structures inside databases and spatial indexes."], "3": ["Graphs", "Traversals through shortest paths, spanning trees and connectivity."], "4": ["Paradigms & mathematics", "Dynamic programming, search, number theory, games and geometry, then a timed capstone."]}}, "pl": {"title": "Programming Languages", "short": "PL", "stages": {"1": ["C++", "Ownership and lifetimes, then templates, the STL and atomics."], "2": ["Go", "Goroutines and the scheduler, then idioms for types and errors."], "3": ["Java", "The JVM memory model and GC, then collections and modern Java."]}}, "ld": {"title": "Concurrency & Low-Level Design", "short": "LLD", "stages": {"1": ["Design", "OOP, SOLID, patterns and a method for low-level design interviews."], "2": ["Concurrency", "Races, locks, condition variables, thread pools and lock-free data structures."], "3": ["Case studies", "Complete designs for games and services."]}, "then": ["fm03", "Every order, not a lucky one"]}, "fm": {"title": "Formal Methods & Verification", "short": "Formal", "stages": {"1": ["Specify & check", "States, steps and invariants in TLA+, then what must happen at some time, and what it means to implement a design."], "2": ["Real designs", "Locks and queues, then two-phase commit, Paxos and Raft, broken and repaired by a model checker."], "3": ["Code & proofs", "Holding the running program against its design, and proofs that hold for every size."]}}, "db": {"title": "Databases", "short": "DB", "stages": {"1": ["Data models & indexes", "Choosing a database, then how B+-trees, LSM trees and specialised indexes find data.", "Core"], "2": ["Engine internals", "Pages, buffer pools, write-ahead logging, isolation, query plans and recovery.", "Core"], "3": ["Inside the engine", "One write on 64 cores, many versions of the truth, and how plans are chosen and run at a billion rows per second.", "Deep"], "4": ["Method & measurement", "Read, reproduce, measure, and know the lower bound before you design.", "Advanced"], "5": ["Storage engines", "Memory, flash and disk: indexes, versions, buffer pools, LSM trees and logs, with their trade-offs derived.", "Advanced"], "6": ["Transactions & correctness", "What isolation means exactly, what agreement costs, and how to catch an engine that breaks its promise.", "Advanced"], "7": ["Query processing", "Fast execution, join theory, and the estimates that optimisers still get wrong.", "Advanced"], "8": ["Network & object storage", "The log as the database, remote memory, commits on object storage, and the lakehouse.", "Advanced"], "9": ["Big data & new hardware", "Streams, mixed workloads, vectors, GPUs and agents.", "Advanced"], "10": ["Your turn", "From an open problem to a result other people can check.", "Advanced"]}}, "ds": {"title": "Distributed Systems", "short": "DS", "stages": {"1": ["Models, time & impossibility", "What can fail, what we can know about time, and what is impossible."], "2": ["Data distribution", "Partitioning, replication, conflicts and consistency."], "3": ["Agreement", "Broadcast, consensus, coordination and Byzantine faults."], "4": ["Transactions & resilience", "Distributed transactions, locks and reliability patterns."]}, "then": ["fm04", "Find the run that breaks them"]}, "sd": {"title": "System Design", "short": "SD", "stages": {"1": ["Building blocks", "Estimation, caching, scaling, APIs, messaging, data encoding and workflows."], "2": ["Data in motion & at the edge", "Stream processing, rate limiting, pagination, geo-distribution and blobs."], "3": ["Design problems", "End-to-end designs you can load-test."], "4": ["Real systems", "How production systems implement these ideas."]}}, "dp": {"title": "Data Processing", "short": "Data", "stages": {"1": ["Batch", "Shuffles, skew, failures, and tables made of files."], "2": ["Streams", "Time without an end, state, exactly-once results and views that keep themselves up to date."]}}, "ai": {"title": "AI", "short": "AI", "stages": {"1": ["The mathematics", "Gradients through a trillion weights, information, high-dimensional geometry and optimisation.", "Core"], "2": ["Why deep learning works", "Generalisation beyond the classical bounds, and how signals survive a hundred layers.", "Deep"], "3": ["Language models", "The transformer derived piece by piece, positions and long context, scaling laws and training across thousands of chips.", "Deep"], "4": ["Generative models & reinforcement learning", "The ELBO, diffusion and flows, policy gradients, and training from preferences and verifiable rewards.", "Deep"], "5": ["The science of models", "In-context learning, circuits and superposition, measuring and overseeing models, and doing research yourself.", "Advanced"]}}};
  const CS_MODS = [
    {"id": "cf01", "n": 1, "kind": "cs", "course": "Foundations", "t": "Bits, Boolean algebra & logic gates", "path": "01-computer-science-and-engineering/core-concepts/interactive/01-bits-logic.html", "pre": [], "stage": 1, "ready": true, "x": "Flip bits in two's complement and watch overflow, master bitwise tricks, prove Boolean identities and wire gates into a ripple-carry adder.", "pth": "cf"},
    {"id": "cf02", "n": 2, "kind": "cs", "course": "Foundations", "t": "The CPU: pipelines, branch prediction & parallelism", "path": "01-computer-science-and-engineering/core-concepts/interactive/02-cpu-pipelines.html", "pre": ["cf01"], "stage": 1, "ready": true, "x": "Step a pipeline through hazards, beat a branch predictor on sorted vs random data, and measure Amdahl's law and context-switch costs.", "pth": "cf"},
    {"id": "cf03", "n": 3, "kind": "cs", "course": "Foundations", "t": "Memory hierarchy & caches", "path": "01-computer-science-and-engineering/core-concepts/interactive/03-caches.html", "pre": ["cf02"], "stage": 1, "ready": true, "x": "Cache simulator: direct-mapped vs set-associative, LRU, row- vs column-major traversal, false sharing between cores.", "pth": "cf"},
    {"id": "cf04", "n": 4, "kind": "cs", "course": "Foundations", "t": "Virtual memory, paging & the TLB", "path": "01-computer-science-and-engineering/core-concepts/interactive/04-virtual-memory.html", "pre": ["cf03"], "stage": 2, "ready": true, "x": "Walk a multi-level page table, count TLB misses, and race FIFO, LRU and Clock page replacement (and see Belady's anomaly).", "pth": "cf"},
    {"id": "cf05", "n": 5, "kind": "cs", "course": "Foundations", "t": "Storage: HDDs, SSDs & the I/O path", "path": "01-computer-science-and-engineering/core-concepts/interactive/05-storage-devices.html", "pre": ["cf03"], "stage": 2, "ready": true, "x": "Seek-and-rotate disk model, SSD flash translation layer and write amplification, fsync and durability.", "pth": "cf"},
    {"id": "cf06", "n": 6, "kind": "cs", "course": "Foundations", "t": "File systems & system calls", "path": "01-computer-science-and-engineering/core-concepts/interactive/06-file-systems-syscalls.html", "pre": ["cf04", "cf05"], "stage": 2, "ready": true, "x": "Explore inodes and extents, crash a journaling file system mid-write, and measure the cost of crossing into the kernel.", "pth": "cf"},
    {"id": "cf07", "n": 7, "kind": "cs", "course": "Foundations", "t": "Networking: from packets to TCP", "path": "01-computer-science-and-engineering/core-concepts/interactive/07-networking-tcp.html", "pre": ["cf01"], "stage": 2, "ready": true, "x": "Simulate the handshake, sliding windows, loss and retransmission, slow start and the AIMD congestion sawtooth.", "pth": "cf"},
    {"id": "da01", "n": 1, "kind": "cs", "course": "DSA", "t": "Complexity, recursion & divide-and-conquer", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/01-complexity-recursion.html", "pre": [], "stage": 1, "ready": true, "x": "Grow recursion trees live, read off the master theorem, and compare growth rates on a log scale.", "pth": "da"},
    {"id": "da02", "n": 2, "kind": "cs", "course": "DSA", "t": "Sorting & searching", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/02-sorting-searching.html", "pre": ["da01"], "stage": 1, "ready": true, "x": "Sorting race with comparison and swap counters on adversarial inputs; binary search on the answer.", "pth": "da"},
    {"id": "da03", "n": 3, "kind": "cs", "course": "DSA", "t": "Two pointers, sliding windows & monotonic stacks", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/03-linear-patterns.html", "pre": ["da02"], "stage": 1, "ready": true, "x": "Drive windows and pointers over arrays, watch a monotonic stack answer next-greater queries, merge intervals.", "pth": "da"},
    {"id": "da04", "n": 4, "kind": "cs", "course": "DSA", "t": "Hashing, Bloom filters & sketches", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/04-hashing-sketches.html", "pre": ["da01"], "stage": 1, "ready": true, "x": "Load factor vs probe length for chaining and open addressing; tune a Bloom filter's false-positive rate; count-min heavy hitters.", "pth": "da"},
    {"id": "da05", "n": 5, "kind": "cs", "course": "DSA", "t": "Trees, balanced BSTs & heaps", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/05-trees-heaps.html", "pre": ["da02"], "stage": 2, "ready": true, "x": "Insert into AVL and red-black trees and watch rotations; sift a heap; traversal orders.", "pth": "da"},
    {"id": "da06", "n": 6, "kind": "cs", "course": "DSA", "t": "Tries, string matching & suffix arrays", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/06-strings.html", "pre": ["da04"], "stage": 2, "ready": true, "x": "Build KMP failure functions and Z-arrays, break a rolling hash, construct a suffix array with LCP.", "pth": "da"},
    {"id": "da07", "n": 7, "kind": "cs", "course": "DSA", "t": "Range queries: segment trees, Fenwick & √ decomposition", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/07-range-queries.html", "pre": ["da05"], "stage": 2, "ready": true, "x": "Point and range updates with lazy propagation, Fenwick bit tricks, coordinate compression.", "pth": "da"},
    {"id": "da08", "n": 8, "kind": "cs", "course": "DSA", "t": "B-trees, LSM trees, skip lists & Merkle trees", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/08-storage-structures.html", "pre": ["da05"], "stage": 2, "ready": true, "x": "Split and merge B-tree pages, compact an LSM tree, flip coins for skip-list levels, diff two Merkle trees.", "pth": "da"},
    {"id": "da09", "n": 9, "kind": "cs", "course": "DSA", "t": "Spatial & interval structures", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/09-spatial-intervals.html", "pre": ["da05"], "stage": 2, "ready": true, "x": "Range and nearest-neighbour queries in quadtrees and R-trees; stabbing queries in interval trees.", "pth": "da"},
    {"id": "da10", "n": 10, "kind": "cs", "course": "DSA", "t": "Graphs: representation, BFS & DFS", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/10-graph-traversal.html", "pre": ["da03"], "stage": 3, "ready": true, "x": "Run BFS and DFS on graphs and grids, classify edges, flood-fill and multi-source BFS.", "pth": "da"},
    {"id": "da11", "n": 11, "kind": "cs", "course": "DSA", "t": "Cycles, bipartiteness, topological order & state spaces", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/11-graph-structure.html", "pre": ["da10"], "stage": 3, "ready": true, "x": "Detect cycles, 2-colour graphs, schedule tasks with Kahn's algorithm, search puzzle state spaces.", "pth": "da"},
    {"id": "da12", "n": 12, "kind": "cs", "course": "DSA", "t": "Algorithms on trees: LCA, diameter & rerooting", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/12-tree-algorithms.html", "pre": ["da10"], "stage": 3, "ready": true, "x": "Binary-lifting LCA, tree diameter by double BFS, rerooting DP animated.", "pth": "da"},
    {"id": "da13", "n": 13, "kind": "cs", "course": "DSA", "t": "Shortest paths", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/13-shortest-paths.html", "pre": ["da11", "da05"], "stage": 3, "ready": true, "x": "Race Dijkstra, Bellman–Ford, 0-1 BFS and Floyd–Warshall; plant negative cycles and watch which ones notice.", "pth": "da"},
    {"id": "da14", "n": 14, "kind": "cs", "course": "DSA", "t": "Union–find & minimum spanning trees", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/14-dsu-mst.html", "pre": ["da10"], "stage": 3, "ready": true, "x": "Union by rank and path compression visualised; Kruskal vs Prim on the same graph.", "pth": "da"},
    {"id": "da15", "n": 15, "kind": "cs", "course": "DSA", "t": "Bridges, articulation points, SCCs & Euler tours", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/15-connectivity.html", "pre": ["da11"], "stage": 3, "ready": true, "x": "Tarjan low-link values step by step, Kosaraju's two passes, Hierholzer's Euler circuit.", "pth": "da"},
    {"id": "da16", "n": 16, "kind": "cs", "course": "DSA", "t": "Dynamic programming", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/16-dynamic-programming.html", "pre": ["da01"], "stage": 4, "ready": true, "x": "Fill DP tables cell by cell for knapsack, LIS and edit distance; design states and see the reconstruction.", "pth": "da"},
    {"id": "da17", "n": 17, "kind": "cs", "course": "DSA", "t": "Backtracking & constructive search", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/17-backtracking.html", "pre": ["da01"], "stage": 4, "ready": true, "x": "N-queens and Sudoku with pruning counters; how ordering heuristics shrink the search tree.", "pth": "da"},
    {"id": "da18", "n": 18, "kind": "cs", "course": "DSA", "t": "Number theory, combinatorics & bit tricks", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/18-number-theory-bits.html", "pre": ["da01"], "stage": 4, "ready": true, "x": "Sieve, gcd and modular inverses, fast exponentiation, nCr mod p, bitmask DP.", "pth": "da"},
    {"id": "da19", "n": 19, "kind": "cs", "course": "DSA", "t": "Game theory & computational geometry", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/19-games-geometry.html", "pre": ["da18"], "stage": 4, "ready": true, "x": "Play Nim against Sprague–Grundy; orientation tests, convex hull and segment intersection.", "pth": "da"},
    {"id": "da20", "n": 20, "kind": "cs", "course": "DSA", "t": "Capstone: timed problem solving", "path": "01-computer-science-and-engineering/ds-and-algo/interactive/20-capstone.html", "pre": ["da13", "da16"], "stage": 4, "ready": true, "x": "Timed challenges from the editorials: pick the pattern, predict complexity, submit.", "pth": "da"},
    {"id": "pl01", "n": 1, "kind": "cs", "course": "PL", "t": "C++: memory, RAII, smart pointers & move semantics", "path": "01-computer-science-and-engineering/programming-languages/interactive/01-cpp-ownership.html", "pre": [], "stage": 1, "ready": true, "x": "Object-lifetime visualiser: copies vs moves, unique_ptr and shared_ptr reference counts, dangling references.", "pth": "pl"},
    {"id": "pl02", "n": 2, "kind": "cs", "course": "PL", "t": "C++: templates, the STL & lock-free programming", "path": "01-computer-science-and-engineering/programming-languages/interactive/02-cpp-templates-atomics.html", "pre": ["pl01", "ld03"], "stage": 1, "ready": true, "x": "Container complexity race, template instantiation, and memory_order litmus tests.", "pth": "pl"},
    {"id": "pl03", "n": 3, "kind": "cs", "course": "PL", "t": "Go: goroutines, channels & the scheduler", "path": "01-computer-science-and-engineering/programming-languages/interactive/03-go-concurrency.html", "pre": ["ld03"], "stage": 2, "ready": true, "x": "G-M-P scheduler simulation, select and buffered channels, deadlock and leak detection.", "pth": "pl"},
    {"id": "pl04", "n": 4, "kind": "cs", "course": "PL", "t": "Go: types, interfaces, errors & toolchain", "path": "01-computer-science-and-engineering/programming-languages/interactive/04-go-idioms.html", "pre": ["pl03"], "stage": 2, "ready": true, "x": "Interface satisfaction quizzes, error wrapping chains, escape analysis.", "pth": "pl"},
    {"id": "pl05", "n": 5, "kind": "cs", "course": "PL", "t": "Java: JVM memory, garbage collection & the JMM", "path": "01-computer-science-and-engineering/programming-languages/interactive/05-jvm-memory-gc.html", "pre": ["ld03"], "stage": 3, "ready": true, "x": "Generational GC simulator, happens-before litmus tests, volatile and synchronized.", "pth": "pl"},
    {"id": "pl06", "n": 6, "kind": "cs", "course": "PL", "t": "Java: collections, generics & modern Java", "path": "01-computer-science-and-engineering/programming-languages/interactive/06-java-collections.html", "pre": ["pl05"], "stage": 3, "ready": true, "x": "HashMap internals and resizing, generics variance, streams and records.", "pth": "pl"},
    {"id": "pl07", "n": 7, "kind": "cs", "course": "PL", "t": "C++: type deduction, forwarding & compile-time interfaces", "path": "01-computer-science-and-engineering/programming-languages/interactive/07-cpp-types-forwarding.html", "pre": ["pl02"], "stage": 1, "ready": true, "x": "Find out what T becomes, pass arguments on without a copy, and say at the door which types may come in.", "pth": "pl"},
    {"id": "pl08", "n": 8, "kind": "cs", "course": "PL", "t": "Go in production: a service from start to shutdown", "path": "01-computer-science-and-engineering/programming-languages/interactive/08-go-production.html", "pre": ["pl04"], "stage": 2, "ready": true, "x": "Let one request fetch for four thousand, retry without a stampede, and stop a server while guests are still eating.", "pth": "pl"},
    {"id": "pl09", "n": 9, "kind": "cs", "course": "PL", "t": "Java's toolkit: strings, input, order & parallel work", "path": "01-computer-science-and-engineering/programming-languages/interactive/09-java-toolkit.html", "pre": ["pl06"], "stage": 3, "ready": true, "x": "See a loop copy ten billion letters, break a comparator, and steal work from the right end.", "pth": "pl"},
    {"id": "ld01", "n": 1, "kind": "cs", "course": "LLD", "t": "OOP, SOLID & design patterns", "path": "01-computer-science-and-engineering/low-level-design/interactive/01-oop-solid-patterns.html", "pre": [], "stage": 1, "ready": true, "x": "Spot the violated principle, refactor the smell, and pick the pattern that fits.", "pth": "ld"},
    {"id": "ld02", "n": 2, "kind": "cs", "course": "LLD", "t": "The low-level design method", "path": "01-computer-science-and-engineering/low-level-design/interactive/02-lld-method.html", "pre": ["ld01"], "stage": 1, "ready": true, "x": "Walk the framework (requirements, entities, relationships, APIs) on a locker and inventory system.", "pth": "ld"},
    {"id": "ld03", "n": 3, "kind": "cs", "course": "LLD", "t": "Threads, races & memory visibility", "path": "01-computer-science-and-engineering/low-level-design/interactive/03-races-visibility.html", "pre": ["cf03"], "stage": 2, "ready": true, "x": "Interleaving explorer: lost updates, check-then-act, publication without happens-before.", "pth": "ld"},
    {"id": "ld04", "n": 4, "kind": "cs", "course": "LLD", "t": "Locks, condition variables & semaphores", "path": "01-computer-science-and-engineering/low-level-design/interactive/04-sync-primitives.html", "pre": ["ld03"], "stage": 2, "ready": true, "x": "Solve the classics under an adversarial scheduler: bounded buffer, readers–writers, dining philosophers, sleeping barber, H₂O.", "pth": "ld"},
    {"id": "ld05", "n": 5, "kind": "cs", "course": "LLD", "t": "Thread pools, futures & schedulers", "path": "01-computer-science-and-engineering/low-level-design/interactive/05-executors-futures.html", "pre": ["ld04"], "stage": 2, "ready": true, "x": "Size pools with Little's law, build a delayed task scheduler, chain futures and callbacks.", "pth": "ld"},
    {"id": "ld06", "n": 6, "kind": "cs", "course": "LLD", "t": "Concurrent & lock-free data structures", "path": "01-computer-science-and-engineering/low-level-design/interactive/06-concurrent-structures.html", "pre": ["ld04"], "stage": 2, "ready": true, "x": "Lock striping in a concurrent hash map, CAS retry loops, the ABA problem in a lock-free queue.", "pth": "ld"},
    {"id": "ld07", "n": 7, "kind": "cs", "course": "LLD", "t": "Case studies: game engines", "path": "01-computer-science-and-engineering/low-level-design/interactive/07-case-games.html", "pre": ["ld02"], "stage": 3, "ready": true, "x": "Design and play tic-tac-toe, Connect Four, Snake & Ladder and chess rule engines.", "pth": "ld"},
    {"id": "ld08", "n": 8, "kind": "cs", "course": "LLD", "t": "Case studies: services", "path": "01-computer-science-and-engineering/low-level-design/interactive/08-case-services.html", "pre": ["ld02", "ld05"], "stage": 3, "ready": true, "x": "Rate limiter, pub-sub broker, logger, cache, booking, ride matching and meeting scheduler designs under load.", "pth": "ld"},
    {"id": "ld09", "n": 9, "kind": "cs", "course": "LLD", "t": "Coordination puzzles: turns, groups & rendezvous", "path": "01-computer-science-and-engineering/low-level-design/interactive/09-coordination-puzzles.html", "pre": ["ld04", "ld05"], "stage": 2, "ready": true, "x": "Form water molecules without a gap, share a bathroom without starving anyone, and wake Santa at the right moment.", "pth": "ld"},
    {"id": "tla1", "n": 1, "kind": "cs", "course": "Formal", "t": "TLA+ from first principles", "path": "01-computer-science-and-engineering/formal-methods/tla-plus.html", "pre": ["lg01"], "stage": 1, "ready": true, "x": "Write specs, play the scheduler and run a model checker in the browser.", "pth": "fm"},
    {"id": "fm02", "n": 2, "kind": "cs", "course": "Formal", "t": "Liveness, fairness & refinement", "path": "01-computer-science-and-engineering/formal-methods/02-liveness-refinement.html", "pre": ["tla1"], "stage": 1, "ready": true, "x": "Tap together endless runs, starve a process fairly, and show that two buffers are one queue.", "pth": "fm"},
    {"id": "fm03", "n": 3, "kind": "cs", "course": "Formal", "t": "Verifying concurrent code", "path": "01-computer-science-and-engineering/formal-methods/03-concurrent-code.html", "pre": ["fm02", "ld06"], "stage": 2, "ready": true, "x": "Put a bounded queue to sleep for ever, steal a plate from a lock-free stack, and break a proven lock with store buffers.", "pth": "fm"},
    {"id": "fm04", "n": 4, "kind": "cs", "course": "Formal", "t": "Verifying distributed protocols", "path": "01-computer-science-and-engineering/formal-methods/04-distributed-protocols.html", "pre": ["fm02", "ds10", "ds13"], "stage": 2, "ready": true, "x": "Repair two-phase commit, change one word in Paxos, and make Raft lose a committed entry in eight steps.", "pth": "fm"},
    {"id": "fm05", "n": 5, "kind": "cs", "course": "Formal", "t": "From design to real code", "path": "01-computer-science-and-engineering/formal-methods/05-design-to-code.html", "pre": ["fm02", "ld04"], "stage": 3, "ready": true, "x": "Shrink a failing test to three lines, judge a history by hand and by machine, and replay a cluster from a seed.", "pth": "fm"},
    {"id": "fm06", "n": 6, "kind": "cs", "course": "Formal", "t": "Machine-checked proofs", "path": "01-computer-science-and-engineering/formal-methods/06-machine-checked-proofs.html", "pre": ["tla1", "da01"], "stage": 3, "ready": true, "x": "Find the sentence that carries a loop, watch a solver reason, and let a program prove itself right.", "pth": "fm"},
    {"id": "db01", "n": 1, "kind": "cs", "course": "DB", "t": "Choosing a database: data models & workloads", "path": "01-computer-science-and-engineering/system-design/interactive/db-01-data-models.html", "pre": [], "stage": 1, "ready": true, "x": "Match workloads to relational, document, wide-column, key-value, graph and time-series stores.", "pth": "db"},
    {"id": "db02", "n": 2, "kind": "cs", "course": "DB", "t": "Index fundamentals & B+-tree indexes", "path": "01-computer-science-and-engineering/system-design/interactive/db-02-btree-indexes.html", "pre": ["db01", "da08"], "stage": 1, "ready": true, "x": "Page-level B+-tree: count disk reads for point and range lookups, clustered vs secondary indexes.", "pth": "db"},
    {"id": "db03", "n": 3, "kind": "cs", "course": "DB", "t": "LSM trees & compaction", "path": "01-computer-science-and-engineering/system-design/interactive/db-03-lsm-compaction.html", "pre": ["db02"], "stage": 1, "ready": true, "x": "Memtable to SSTables, leveled vs tiered compaction, the read/write/space amplification triangle.", "pth": "db"},
    {"id": "db04", "n": 4, "kind": "cs", "course": "DB", "t": "Hash, bitmap, full-text & graph indexes", "path": "01-computer-science-and-engineering/system-design/interactive/db-04-special-indexes.html", "pre": ["db02"], "stage": 1, "ready": true, "x": "Build an inverted index and rank results, AND bitmaps, choose an index for a query.", "pth": "db"},
    {"id": "db05", "n": 5, "kind": "cs", "course": "DB", "t": "Storage engines: pages, buffer pool & WAL", "path": "01-computer-science-and-engineering/system-design/interactive/db-05-storage-engine.html", "pre": ["db02", "cf05"], "stage": 2, "ready": true, "x": "Evict from a buffer pool, crash the engine, and replay the write-ahead log (redo and undo).", "pth": "db"},
    {"id": "db06", "n": 6, "kind": "cs", "course": "DB", "t": "Transactions, isolation & MVCC", "path": "01-computer-science-and-engineering/system-design/interactive/db-06-transactions-isolation.html", "pre": ["db05"], "stage": 2, "ready": true, "x": "Schedule two transactions and hunt anomalies (dirty read, lost update, write skew, phantoms) under each isolation level.", "pth": "db"},
    {"id": "db07", "n": 7, "kind": "cs", "course": "DB", "t": "Schema design & query execution", "path": "01-computer-science-and-engineering/system-design/interactive/db-07-queries-schema.html", "pre": ["db02"], "stage": 2, "ready": true, "x": "Normalise a schema, then cost nested-loop, hash and merge joins and read the query plan.", "pth": "db"},
    {"id": "db08", "n": 8, "kind": "cs", "course": "DB", "t": "Backup, restore & point-in-time recovery", "path": "01-computer-science-and-engineering/system-design/interactive/db-08-backup-recovery.html", "pre": ["db05"], "stage": 2, "ready": true, "x": "Combine snapshots and log replay on a timeline; trade off RPO, RTO and cost.", "pth": "db"},
    {"id": "db09", "n": 9, "kind": "cs", "course": "DB", "t": "Inside one write: latches, B-link trees & the log pipeline", "path": "01-computer-science-and-engineering/system-design/interactive/db-09-write-path.html", "pre": ["db05", "db02", "ld04"], "stage": 3, "ready": true, "x": "Be the reader who arrives in the middle of a page split, and watch 40,000 commits share 1,000 disk flushes.", "pth": "db"},
    {"id": "db10", "n": 10, "kind": "cs", "course": "DB", "t": "MVCC to the bottom: visibility, garbage, gap locks & serializability", "path": "01-computer-science-and-engineering/system-design/interactive/db-10-mvcc-internals.html", "pre": ["db06", "db09", "db03"], "stage": 3, "ready": true, "x": "Leave a transaction open and watch the undo log grow, then lock a row that does not exist.", "pth": "db"},
    {"id": "db11", "n": 11, "kind": "cs", "course": "DB", "t": "Optimisers & execution engines: estimates, join order, vectors", "path": "01-computer-science-and-engineering/system-design/interactive/db-11-optimizer-execution.html", "pre": ["db07", "cf03"], "stage": 3, "ready": true, "x": "See estimates go wrong by a factor of a thousand in six joins, and find the batch size that a CPU likes best.", "pth": "db"},
    {"id": "dr01", "n": 12, "kind": "cs", "course": "DB", "t": "The craft: reading, reproducing & benchmarking", "path": "07-database-research/01-research-craft.html", "pre": ["db11"], "stage": 4, "ready": true, "x": "Break an honest-looking benchmark in five ways, then put error bars on a speed-up.", "pth": "db"},
    {"id": "dr02", "n": 13, "kind": "cs", "course": "DB", "t": "Cost models, lower bounds & queues", "path": "07-database-research/02-cost-models.html", "pre": ["da08", "sd03"], "stage": 4, "ready": true, "x": "Count block transfers, prove no index can do better, and see why the last 20% of utilisation costs the most.", "pth": "db"},
    {"id": "dr03", "n": 14, "kind": "cs", "course": "DB", "t": "In-memory indexes: radix trees & optimistic latches", "path": "07-database-research/03-concurrent-indexes.html", "pre": ["db09", "dr02"], "stage": 5, "ready": true, "x": "Grow an adaptive radix tree and race readers against writers with version checks instead of latches.", "pth": "db"},
    {"id": "dr04", "n": 15, "kind": "cs", "course": "DB", "t": "Memory-speed transactions & version garbage", "path": "07-database-research/04-memory-transactions.html", "pre": ["db10", "dr03"], "stage": 5, "ready": true, "x": "Remove the global counter from an engine, then let one long reader bury it in old versions.", "pth": "db"},
    {"id": "dr05", "n": 16, "kind": "cs", "course": "DB", "t": "Buffer managers for NVMe", "path": "07-database-research/05-buffer-nvme.html", "pre": ["db05", "dr02"], "stage": 5, "ready": true, "x": "Follow a page access down to the nanosecond, and find where a million reads per second go.", "pth": "db"},
    {"id": "dr06", "n": 17, "kind": "cs", "course": "DB", "t": "The LSM & B-tree design space, derived", "path": "07-database-research/06-lsm-theory.html", "pre": ["db03", "dr02"], "stage": 5, "ready": true, "x": "Split a memory budget between filters optimally, and move along the read-write-space frontier.", "pth": "db"},
    {"id": "dr07", "n": 18, "kind": "cs", "course": "DB", "t": "Parallel logs, checkpoints & instant recovery", "path": "07-database-research/07-logging-recovery.html", "pre": ["db09", "dr04"], "stage": 5, "ready": true, "x": "Crash an engine with eight logs and rebuild one consistent state from them.", "pth": "db"},
    {"id": "dr08", "n": 19, "kind": "cs", "course": "DB", "t": "The theory of isolation", "path": "07-database-research/08-isolation-theory.html", "pre": ["db10", "tla1"], "stage": 6, "ready": true, "x": "Draw dependency graphs, find the cycle, and prove what snapshot isolation allows.", "pth": "db"},
    {"id": "dr09", "n": 20, "kind": "cs", "course": "DB", "t": "Agreement in databases: commit, quorums & avoiding both", "path": "07-database-research/09-distributed-commit.html", "pre": ["ds10", "ds13", "dr08"], "stage": 6, "ready": true, "x": "Count the round trips of five commit protocols, and find transactions that need none.", "pth": "db"},
    {"id": "dr10", "n": 21, "kind": "cs", "course": "DB", "t": "Catching a database in a lie", "path": "07-database-research/10-testing-engines.html", "pre": ["dr08"], "stage": 6, "ready": true, "x": "Read a history of answers and prove that no correct engine could have given them.", "pth": "db"},
    {"id": "dr11", "n": 22, "kind": "cs", "course": "DB", "t": "Vectorised & compiled execution", "path": "07-database-research/11-vectors-compilers.html", "pre": ["db11"], "stage": 7, "ready": true, "x": "Run one query tuple by tuple, in vectors and as compiled code, and count cycles.", "pth": "db"},
    {"id": "dr12", "n": 23, "kind": "cs", "course": "DB", "t": "Join theory: from Yannakakis to worst-case optimal", "path": "07-database-research/12-join-theory.html", "pre": ["dr11"], "stage": 7, "ready": true, "x": "Make every pairwise join plan explode on a triangle, then answer it in optimal time.", "pth": "db"},
    {"id": "dr13", "n": 24, "kind": "cs", "course": "DB", "t": "Optimisers & cardinality estimation", "path": "07-database-research/13-optimisers.html", "pre": ["db11", "dr12"], "stage": 7, "ready": true, "x": "Watch a small estimation error grow through five joins, and compare guesses with guarantees.", "pth": "db"},
    {"id": "dr14", "n": 25, "kind": "cs", "course": "DB", "t": "Disaggregated engines: the log is the database", "path": "07-database-research/14-log-is-database.html", "pre": ["dr07", "dr09"], "stage": 8, "ready": true, "x": "Ship only the log, lose a data centre, and see which writes survive.", "pth": "db"},
    {"id": "dr15", "n": 26, "kind": "cs", "course": "DB", "t": "Remote memory: RDMA & CXL", "path": "07-database-research/15-remote-memory.html", "pre": ["dr03", "dr14"], "stage": 8, "ready": true, "x": "Walk a B-tree that lives in another machine, and crash that machine in the middle.", "pth": "db"},
    {"id": "dr16", "n": 27, "kind": "cs", "course": "DB", "t": "Committing transactions on object storage", "path": "07-database-research/16-object-storage-commit.html", "pre": ["db09", "ds09"], "stage": 8, "ready": true, "x": "Trade money against waiting, let a dead writer come back, and build a log out of nothing but objects.", "pth": "db"},
    {"id": "dr17", "n": 28, "kind": "cs", "course": "DB", "t": "Table formats & file formats", "path": "07-database-research/17-lakehouse.html", "pre": ["dp01", "dr16"], "stage": 8, "ready": true, "x": "Commit across two tables with one atomic write, and choose an encoding by its decode speed.", "pth": "db"},
    {"id": "dr18", "n": 29, "kind": "cs", "course": "DB", "t": "Streams & incremental views", "path": "07-database-research/18-streams-ivm.html", "pre": ["dp03"], "stage": 9, "ready": true, "x": "Differentiate a query, and keep its answer fresh for the price of the change.", "pth": "db"},
    {"id": "dr19", "n": 30, "kind": "cs", "course": "DB", "t": "Big data, HTAP & specialised engines", "path": "07-database-research/19-big-data-htap.html", "pre": ["dp01", "dr04", "dr11"], "stage": 9, "ready": true, "x": "Serve fresh analytics beside transactions, and answer in kilobytes what would need gigabytes.", "pth": "db"},
    {"id": "dr20", "n": 31, "kind": "cs", "course": "DB", "t": "Vector search as a database problem", "path": "07-database-research/20-vector-search.html", "pre": ["ai03", "dr05"], "stage": 9, "ready": true, "x": "Walk a proximity graph on disk, add a filter, and watch the recall collapse.", "pth": "db"},
    {"id": "dr21", "n": 32, "kind": "cs", "course": "DB", "t": "GPUs, learned components & agents", "path": "07-database-research/21-gpus-learning-agents.html", "pre": ["ai05", "dr13"], "stage": 9, "ready": true, "x": "Find the point where a GPU stops paying, and make a learned index fail safely.", "pth": "db"},
    {"id": "dr22", "n": 33, "kind": "cs", "course": "DB", "t": "Your contribution: from question to paper", "path": "07-database-research/22-research-capstone.html", "pre": ["dr01", "dr02"], "stage": 10, "ready": true, "x": "Turn an open problem into one sharp claim, a prototype, an ablation and a submission.", "pth": "db"},
    {"id": "ds01", "n": 1, "kind": "cs", "course": "DS", "t": "System models & partial failure", "path": "01-computer-science-and-engineering/system-design/interactive/ds-01-failure-models.html", "pre": ["cf07"], "stage": 1, "ready": true, "x": "Drop, delay and duplicate messages; tune a timeout-based failure detector and see its false positives.", "pth": "ds"},
    {"id": "ds02", "n": 2, "kind": "cs", "course": "DS", "t": "CAP, PACELC & consistency models", "path": "01-computer-science-and-engineering/system-design/interactive/ds-02-cap-consistency.html", "pre": ["ds01"], "stage": 1, "ready": true, "x": "Partition a replicated store and check histories against linearizable, sequential, causal and eventual consistency.", "pth": "ds"},
    {"id": "ds03", "n": 3, "kind": "cs", "course": "DS", "t": "Time & clocks: Lamport, vector clocks, HLC", "path": "01-computer-science-and-engineering/system-design/interactive/ds-03-time-clocks.html", "pre": ["ds01"], "stage": 1, "ready": true, "x": "Draw a space-time diagram and let Lamport and vector clocks label it; detect concurrency.", "pth": "ds"},
    {"id": "ds04", "n": 4, "kind": "cs", "course": "DS", "t": "FLP: why consensus is impossible", "path": "01-computer-science-and-engineering/system-design/interactive/ds-04-flp.html", "pre": ["ds03"], "stage": 1, "ready": true, "x": "Play the adversarial scheduler that keeps consensus undecided forever with a single crash.", "pth": "ds"},
    {"id": "ds05", "n": 5, "kind": "cs", "course": "DS", "t": "Partitioning & consistent hashing", "path": "01-computer-science-and-engineering/system-design/interactive/ds-05-partitioning.html", "pre": ["ds01", "da04"], "stage": 2, "ready": true, "x": "Add nodes to a hash ring with virtual nodes and count moved keys; find hot partitions.", "pth": "ds"},
    {"id": "ds06", "n": 6, "kind": "cs", "course": "DS", "t": "Replication & the write path", "path": "01-computer-science-and-engineering/system-design/interactive/ds-06-replication.html", "pre": ["ds05"], "stage": 2, "ready": true, "x": "Leader/follower lag, quorums with R + W > N, read repair, sloppy quorums and hinted handoff.", "pth": "ds"},
    {"id": "ds07", "n": 7, "kind": "cs", "course": "DS", "t": "Conflicts & CRDTs", "path": "01-computer-science-and-engineering/system-design/interactive/ds-07-conflicts-crdts.html", "pre": ["ds06", "ds03"], "stage": 2, "ready": true, "x": "Concurrent edits on replicas: last-writer-wins loses data, CRDT counters and sets merge correctly.", "pth": "ds"},
    {"id": "ds08", "n": 8, "kind": "cs", "course": "DS", "t": "Broadcast primitives & change data capture", "path": "01-computer-science-and-engineering/system-design/interactive/ds-08-broadcast-cdc.html", "pre": ["ds03"], "stage": 3, "ready": true, "x": "Reliable, FIFO, causal and total-order broadcast compared; tail a log into downstream systems.", "pth": "ds"},
    {"id": "ds09", "n": 9, "kind": "cs", "course": "DS", "t": "Consensus with a leader: Raft", "path": "01-computer-science-and-engineering/system-design/interactive/ds-09-raft.html", "pre": ["ds04", "ds08"], "stage": 3, "ready": true, "x": "Elect leaders and replicate logs while you partition and crash nodes; watch commit indices.", "pth": "ds"},
    {"id": "ds10", "n": 10, "kind": "cs", "course": "DS", "t": "Paxos & leaderless consensus", "path": "01-computer-science-and-engineering/system-design/interactive/ds-10-paxos-leaderless.html", "pre": ["ds09"], "stage": 3, "ready": true, "x": "Run proposers and acceptors, collide ballots, and see quorum intersection keep the value safe.", "pth": "ds"},
    {"id": "ds11", "n": 11, "kind": "cs", "course": "DS", "t": "Coordination services, membership & failure detection", "path": "01-computer-science-and-engineering/system-design/interactive/ds-11-coordination-membership.html", "pre": ["ds09"], "stage": 3, "ready": true, "x": "ZooKeeper sessions, ephemeral nodes and watches; gossip and SWIM spreading through a cluster.", "pth": "ds"},
    {"id": "ds12", "n": 12, "kind": "cs", "course": "DS", "t": "Byzantine fault tolerance", "path": "01-computer-science-and-engineering/system-design/interactive/ds-12-byzantine.html", "pre": ["ds10"], "stage": 3, "ready": true, "x": "Why 3f + 1 replicas: play traitor generals against PBFT quorums.", "pth": "ds"},
    {"id": "ds13", "n": 13, "kind": "cs", "course": "DS", "t": "Distributed transactions, sagas & locks", "path": "01-computer-science-and-engineering/system-design/interactive/ds-13-distributed-transactions.html", "pre": ["ds09", "db06"], "stage": 4, "ready": true, "x": "2PC blocking, saga compensation, and lease-based locks broken by a GC pause until fencing tokens fix them.", "pth": "ds"},
    {"id": "ds14", "n": 14, "kind": "cs", "course": "DS", "t": "Reliability patterns", "path": "01-computer-science-and-engineering/system-design/interactive/ds-14-reliability-patterns.html", "pre": ["ds01"], "stage": 4, "ready": true, "x": "Retries with backoff and jitter, circuit breakers and bulkheads against a thundering herd.", "pth": "ds"},
    {"id": "sd01", "n": 1, "kind": "cs", "course": "SD", "t": "Back-of-the-envelope estimation & system limits", "path": "01-computer-science-and-engineering/system-design/interactive/sd-01-estimation.html", "pre": [], "stage": 1, "ready": true, "x": "Estimation game against latency numbers and hardware limits; QPS, storage and bandwidth budgets.", "pth": "sd"},
    {"id": "sd02", "n": 2, "kind": "cs", "course": "SD", "t": "Caching", "path": "01-computer-science-and-engineering/system-design/interactive/sd-02-caching.html", "pre": ["sd01"], "stage": 1, "ready": true, "x": "Hit rate vs cache size under Zipf traffic, eviction policies, cache-aside vs write-through, stampedes.", "pth": "sd"},
    {"id": "sd03", "n": 3, "kind": "cs", "course": "SD", "t": "Scaling reads & writes, and queueing theory", "path": "01-computer-science-and-engineering/system-design/interactive/sd-03-scaling-queueing.html", "pre": ["sd01"], "stage": 1, "ready": true, "x": "Latency vs utilisation (M/M/1), replicas, sharding and batching; where contention bites.", "pth": "sd"},
    {"id": "sd04", "n": 4, "kind": "cs", "course": "SD", "t": "APIs & real-time communication", "path": "01-computer-science-and-engineering/system-design/interactive/sd-04-apis-realtime.html", "pre": ["sd01", "cf07"], "stage": 1, "ready": true, "x": "REST, gRPC, GraphQL, WebSockets, SSE and webhooks under the same workload; polling vs push.", "pth": "sd"},
    {"id": "sd05", "n": 5, "kind": "cs", "course": "SD", "t": "Messaging & event streaming", "path": "01-computer-science-and-engineering/system-design/interactive/sd-05-messaging.html", "pre": ["sd03"], "stage": 1, "ready": true, "x": "Queues vs logs, partitions and ordering, consumer groups, at-least-once delivery plus idempotency.", "pth": "sd"},
    {"id": "sd06", "n": 6, "kind": "cs", "course": "SD", "t": "Data formats, compression, encoding & encryption", "path": "01-computer-science-and-engineering/system-design/interactive/sd-06-encoding.html", "pre": ["cf01"], "stage": 1, "ready": true, "x": "Build Huffman and LZ codes, compare JSON vs binary sizes, varints, base64, block cipher modes.", "pth": "sd"},
    {"id": "sd07", "n": 7, "kind": "cs", "course": "SD", "t": "Long-running tasks, sagas & workflows", "path": "01-computer-science-and-engineering/system-design/interactive/sd-07-workflows.html", "pre": ["sd05"], "stage": 1, "ready": true, "x": "Inject failures into multi-step processes and design retries, checkpoints and compensations.", "pth": "sd"},
    {"id": "sd08", "n": 8, "kind": "cs", "course": "SD", "t": "Batch & stream processing", "path": "01-computer-science-and-engineering/system-design/interactive/sd-08-stream-processing.html", "pre": ["sd05"], "stage": 2, "ready": true, "x": "Tumbling, sliding and session windows; watermarks and late data; batch vs streaming results.", "pth": "sd"},
    {"id": "sd09", "n": 9, "kind": "cs", "course": "SD", "t": "Rate limiting, pagination & contention", "path": "01-computer-science-and-engineering/system-design/interactive/sd-09-rate-limit-pagination.html", "pre": ["sd03"], "stage": 2, "ready": true, "x": "Token bucket vs sliding window under bursts; offset vs cursor pagination under concurrent inserts.", "pth": "sd"},
    {"id": "sd10", "n": 10, "kind": "cs", "course": "SD", "t": "Geo-distribution, CDNs & blob storage", "path": "01-computer-science-and-engineering/system-design/interactive/sd-10-geo-blobs.html", "pre": ["sd02", "ds06"], "stage": 2, "ready": true, "x": "Latency map for multi-region designs; chunked uploads, dedup and CDN cache hierarchies.", "pth": "sd"},
    {"id": "sd11", "n": 11, "kind": "cs", "course": "SD", "t": "Design: URL shortener & distributed cache", "path": "01-computer-science-and-engineering/system-design/interactive/sd-11-design-url-cache.html", "pre": ["sd02", "ds05"], "stage": 3, "ready": true, "x": "Size it, generate IDs, shard the cache and survive a node loss.", "pth": "sd"},
    {"id": "sd12", "n": 12, "kind": "cs", "course": "SD", "t": "Design: chat, feeds & notifications", "path": "01-computer-science-and-engineering/system-design/interactive/sd-12-design-chat-feed.html", "pre": ["sd04", "sd05"], "stage": 3, "ready": true, "x": "Fan-out on write vs read with celebrity users; delivery receipts and presence.", "pth": "sd"},
    {"id": "sd13", "n": 13, "kind": "cs", "course": "SD", "t": "Design: payments, ledgers & a stock exchange", "path": "01-computer-science-and-engineering/system-design/interactive/sd-13-design-payments-exchange.html", "pre": ["ds13"], "stage": 3, "ready": true, "x": "Double-entry ledger invariants, idempotent payment APIs, and a matching engine order book.", "pth": "sd"},
    {"id": "sd14", "n": 14, "kind": "cs", "course": "SD", "t": "Design: maps, delivery & job schedulers", "path": "01-computer-science-and-engineering/system-design/interactive/sd-14-design-geo-scheduling.html", "pre": ["sd10", "da09"], "stage": 3, "ready": true, "x": "Proximity search with geohashes, routing, and a distributed job scheduler with leases.", "pth": "sd"},
    {"id": "sd15", "n": 15, "kind": "cs", "course": "SD", "t": "Real systems: Kafka, SQS & RabbitMQ", "path": "01-computer-science-and-engineering/system-design/interactive/sd-15-kafka-queues.html", "pre": ["sd05"], "stage": 4, "ready": true, "x": "Partitions, ISR and acks, consumer lag; queue vs log semantics compared.", "pth": "sd"},
    {"id": "sd16", "n": 16, "kind": "cs", "course": "SD", "t": "Real systems: Redis, DynamoDB, Cassandra & RocksDB", "path": "01-computer-science-and-engineering/system-design/interactive/sd-16-kv-wide-column.html", "pre": ["db03", "ds06"], "stage": 4, "ready": true, "x": "Trace reads and writes through each engine; tunable consistency in practice.", "pth": "sd"},
    {"id": "sd17", "n": 17, "kind": "cs", "course": "SD", "t": "Real systems: InnoDB, PostgreSQL, Aurora, Vitess & CockroachDB", "path": "01-computer-science-and-engineering/system-design/interactive/sd-17-relational-scale.html", "pre": ["db06", "ds09"], "stage": 4, "ready": true, "x": "Compare MVCC implementations, storage-compute separation, sharding proxies and distributed SQL.", "pth": "sd"},
    {"id": "sd18", "n": 18, "kind": "cs", "course": "SD", "t": "Real systems: analytics, search & big data", "path": "01-computer-science-and-engineering/system-design/interactive/sd-18-analytics-search.html", "pre": ["sd08", "db04"], "stage": 4, "ready": true, "x": "Columnar scans in ClickHouse and Pinot, Elasticsearch scoring, MapReduce/Spark/Flink jobs, GFS and Hudi.", "pth": "sd"},
    {"id": "sd19", "n": 19, "kind": "cs", "course": "SD", "t": "Real systems: ZooKeeper, etcd & Consul", "path": "01-computer-science-and-engineering/system-design/interactive/sd-19-coordination-systems.html", "pre": ["ds11"], "stage": 4, "ready": true, "x": "Recipes for locks, leader election and service discovery on a coordination service.", "pth": "sd"},
    {"id": "sd20", "n": 20, "kind": "cs", "course": "SD", "t": "Case studies: ten systems at their breaking point", "path": "01-computer-science-and-engineering/system-design/interactive/sd-20-scaling-case-studies.html", "pre": ["sd17", "sd15", "ds14"], "stage": 4, "ready": true, "x": "OpenAI, Figma, Slack, Shopify, Discord, Stripe, Spotify and GitHub: what saturated first, what they changed and what got harder.", "pth": "sd"},
    {"id": "sd21", "n": 21, "kind": "cs", "course": "SD", "t": "Observability: metrics, traces, logs & alerts that mean something", "path": "01-computer-science-and-engineering/system-design/interactive/sd-21-observability.html", "pre": ["sd03", "ds14"], "stage": 1, "ready": true, "x": "Average ten percentiles and get nonsense, find the critical path of a slow page, and burn an error budget.", "pth": "sd"},
    {"id": "sd22", "n": 22, "kind": "cs", "course": "SD", "t": "Service boundaries & platform services: splitting, identity, flags", "path": "01-computer-science-and-engineering/system-design/interactive/sd-22-service-boundaries.html", "pre": ["sd04", "sd05", "ds13"], "stage": 2, "ready": true, "x": "Watch availability multiply along a chain, take away access that was signed, and switch a feature on for one per cent.", "pth": "sd"},
    {"id": "sd23", "n": 23, "kind": "cs", "course": "SD", "t": "Moving files & live media: uploads, sync, WebRTC", "path": "01-computer-science-and-engineering/system-design/interactive/sd-23-files-media.html", "pre": ["sd10", "cf07", "ds07"], "stage": 2, "ready": true, "x": "Insert one letter into a gigabyte, keep a folder the same on three devices, and open two closed routers from inside.", "pth": "sd"},
    {"id": "dp01", "n": 1, "kind": "cs", "course": "Data", "t": "Batch engines: shuffle, skew, failures & tables made of files", "path": "01-computer-science-and-engineering/system-design/interactive/dp-01-batch-engines.html", "pre": ["sd08", "db11"], "stage": 1, "ready": true, "x": "Drown a disk in shuffle pieces, race stragglers against skew, and turn a heap of files into a table.", "pth": "dp"},
    {"id": "dp02", "n": 2, "kind": "cs", "course": "Data", "t": "Streams: event time, watermarks, state & back-pressure", "path": "01-computer-science-and-engineering/system-design/interactive/dp-02-stream-time-state.html", "pre": ["dp01", "db03"], "stage": 2, "ready": true, "x": "Decide how long to wait for late events, silence one partition, and work off the backlog of an outage.", "pth": "dp"},
    {"id": "dp03", "n": 3, "kind": "cs", "course": "Data", "t": "Exactly once & incremental views: snapshots, transactions, deltas", "path": "01-computer-science-and-engineering/system-design/interactive/dp-03-exactly-once-incremental.html", "pre": ["dp02", "ds13"], "stage": 2, "ready": true, "x": "Photograph a running stream with barriers, fence off zombies, and take the derivative of a SQL query.", "pth": "dp"},
    {"id": "ai01", "n": 1, "kind": "cs", "course": "AI", "t": "Matrix calculus & backpropagation", "path": "06-ai-research/01-matrix-calculus-backprop.html", "pre": ["m09", "m11"], "stage": 1, "ready": true, "x": "Trace blame through a live graph, race forward against reverse mode, and train a network whose gradients you derived.", "pth": "ai"},
    {"id": "ai02", "n": 2, "kind": "cs", "course": "AI", "t": "Probability, likelihood & information", "path": "06-ai-research/02-information-likelihood.html", "pre": ["m01", "m06"], "stage": 1, "ready": true, "x": "Turn surprise into bits, see why training a model is compressing data, and why the direction of a KL divergence matters.", "pth": "ai"},
    {"id": "ai03", "n": 3, "kind": "cs", "course": "AI", "t": "High dimensions, the SVD & random matrices", "path": "06-ai-research/03-high-dimensions-svd.html", "pre": ["m10", "ai02"], "stage": 1, "ready": true, "x": "Watch angles collapse to 90° in high dimensions, cut a matrix down to its rank, and tell signal from noise by its spectrum.", "pth": "ai"},
    {"id": "ai04", "n": 4, "kind": "cs", "course": "AI", "t": "Optimisation: from gradient descent to Adam & Muon", "path": "06-ai-research/04-optimisation.html", "pre": ["ai01", "ai03"], "stage": 1, "ready": true, "x": "Race optimisers down a ravine, find the edge of stability, and derive what each term of Adam repairs.", "pth": "ai"},
    {"id": "ai05", "n": 5, "kind": "cs", "course": "AI", "t": "Generalisation: why big networks don’t overfit", "path": "06-ai-research/05-generalisation.html", "pre": ["ai03", "ai04"], "stage": 2, "ready": true, "x": "Fit pure noise, then push past the interpolation peak and watch the test error fall a second time.", "pth": "ai"},
    {"id": "ai06", "n": 6, "kind": "cs", "course": "AI", "t": "Signal propagation, infinite width & μP", "path": "06-ai-research/06-signal-propagation.html", "pre": ["ai01", "ai03"], "stage": 2, "ready": true, "x": "Send a signal through a hundred layers, find the edge of chaos, and see why learning rates can be tuned on a small model.", "pth": "ai"},
    {"id": "ai07", "n": 7, "kind": "cs", "course": "AI", "t": "The transformer, derived", "path": "06-ai-research/07-transformer.html", "pre": ["ai01", "ai06"], "stage": 3, "ready": true, "x": "Build attention from a soft dictionary lookup, drive the softmax by hand, and count every parameter and every operation.", "pth": "ai"},
    {"id": "ai08", "n": 8, "kind": "cs", "course": "AI", "t": "Tokens, positions & long context", "path": "06-ai-research/08-tokens-positions-context.html", "pre": ["ai07", "m03"], "stage": 3, "ready": true, "x": "Run byte-pair merges, turn rotary clocks, and find out what a KV cache really costs.", "pth": "ai"},
    {"id": "ai09", "n": 9, "kind": "cs", "course": "AI", "t": "Scaling laws & the science of pretraining", "path": "06-ai-research/09-scaling-laws.html", "pre": ["ai02", "ai04", "ai07"], "stage": 3, "ready": true, "x": "Spend a compute budget on size or data, derive the optimal split, and see how extrapolation goes wrong.", "pth": "ai"},
    {"id": "ai10", "n": 10, "kind": "cs", "course": "AI", "t": "Training at scale: parallelism, precision & experts", "path": "06-ai-research/10-training-at-scale.html", "pre": ["ai07", "ai09"], "stage": 3, "ready": true, "x": "Cut a model across thousands of chips along three axes, balance the messages, and route tokens to experts.", "pth": "ai"},
    {"id": "ai11", "n": 11, "kind": "cs", "course": "AI", "t": "Latent variables, the ELBO & energy models", "path": "06-ai-research/11-latent-variables.html", "pre": ["ai02"], "stage": 4, "ready": true, "x": "Squeeze a lower bound against a likelihood nobody can compute, and see what a VAE trades away.", "pth": "ai"},
    {"id": "ai12", "n": 12, "kind": "cs", "course": "AI", "t": "Diffusion, score matching & flow matching", "path": "06-ai-research/12-diffusion-flows.html", "pre": ["ai11", "m15"], "stage": 4, "ready": true, "x": "Dissolve a shape into noise, then run time backwards with nothing but a score field.", "pth": "ai"},
    {"id": "ai13", "n": 13, "kind": "cs", "course": "AI", "t": "Reinforcement learning: Bellman to PPO", "path": "06-ai-research/13-reinforcement-learning.html", "pre": ["ai02", "ai04"], "stage": 4, "ready": true, "x": "Watch values spread through a maze, prove that they must converge, and tame the variance of a policy gradient.", "pth": "ai"},
    {"id": "ai14", "n": 14, "kind": "cs", "course": "AI", "t": "Learning from preferences & rewards: RLHF, DPO, GRPO", "path": "06-ai-research/14-preferences-reasoning.html", "pre": ["ai07", "ai13"], "stage": 4, "ready": true, "x": "Derive DPO from a tilted distribution, over-optimise a flawed reward, and train on answers that can be checked.", "pth": "ai"},
    {"id": "ai15", "n": 15, "kind": "cs", "course": "AI", "t": "What transformers can compute: in-context learning", "path": "06-ai-research/15-in-context-learning.html", "pre": ["ai07", "ai09"], "stage": 5, "ready": true, "x": "Assemble an induction head by hand, compare it with Bayes and with gradient descent, and find what one pass can’t do.", "pth": "ai"},
    {"id": "ai16", "n": 16, "kind": "cs", "course": "AI", "t": "Interpretability: circuits, superposition & sparse autoencoders", "path": "06-ai-research/16-interpretability.html", "pre": ["ai03", "ai07"], "stage": 5, "ready": true, "x": "Pack five features into two dimensions, take them apart again, and test a claim by patching activations.", "pth": "ai"},
    {"id": "ai17", "n": 17, "kind": "cs", "course": "AI", "t": "The science of evaluation & alignment", "path": "06-ai-research/17-evaluation-alignment.html", "pre": ["ai14", "ai16"], "stage": 5, "ready": true, "x": "Put honest error bars on a benchmark, break a metric by optimising it, and ask how weak judges can check strong models.", "pth": "ai"},
    {"id": "ai18", "n": 18, "kind": "cs", "course": "AI", "t": "Doing research: a language model from scratch", "path": "06-ai-research/18-research-capstone.html", "pre": ["ai07", "ai09"], "stage": 5, "ready": true, "x": "Train a small language model in your browser, run a fair ablation with seeds, and write one sharp claim.", "pth": "ai"},
  ];
  /* CS-PATHS:END */
  const STAGES = {
    1: ['Foundations → motion', 'Functions, limits, derivatives and vectors, then describing and causing motion.'],
    2: ['Energy, momentum, oscillation', 'Integrals, Taylor series, fields and ODEs power the conservation laws and resonance.'],
    3: ['Orbits, frames & rigid bodies', 'Linear algebra and multivariable integrals for gravitation, rotating frames and spinning bodies.'],
    4: ['Analytical mechanics', 'Variational calculus, phase space and numerical integration: Lagrange, Hamilton, chaos.'],
  };
  /* PHYSICS-FOUNDATIONS:BEGIN */
  const PF = '03-physics/foundations/';
  const PF_MODS = [
    ['pf01', 1, 'Units and standards', '01-measurement-units.html', [], 1, 'What a measurement is, how to convert units safely, and how the metre and the kilogram went from objects in a vault to constants of nature.'],
    ['pf07', 2, 'Dimensional analysis and estimates', '01b-dimensional-analysis.html', ['pf01'], 1, 'Get the form of a law from units alone: a pendulum, drag, a bomb measured from photographs. Then scaling, powers of ten and Fermi estimates.'],
    ['pf08', 3, 'Measurement errors', '01c-measurement-errors.html', ['pf01'], 1, 'Random and systematic errors, why averaging helps and when it doesn’t, how errors combine, fitting a line, and when two results agree.'],
    ['pf02', 4, 'Time and length', '02-space-time-mass.html', ['pf01'], 1, 'How to know that a clock is steady, how distances from a hair to a star are measured, and why time runs at a different rate on a satellite.'],
    ['pf09', 5, 'Mass', '02b-mass.html', ['pf02'], 1, 'Two kinds of mass and how their equality is tested, mass and energy, and how a kilogram is weighed against Planck’s constant.'],
    ['pf03', 6, 'Temperature', '03-temperature-heat.html', ['pf09'], 2, 'From the feeling of hot and cold to a number: equilibrium, thermometers, absolute zero, and temperature as the motion of molecules.'],
    ['pf10', 7, 'Heat and entropy: a first look', '03b-heat-entropy.html', ['pf03'], 2, 'What flows from hot to cold, why it never flows back, and what it means to count possibilities.'],
    ['pf04', 8, 'Charge, field, voltage and current', '04-charge-fields.html', ['pf09'], 2, 'What electric charge is and why it comes in portions, why physicists believe that fields are real, and what voltage and current mean.'],
    ['pf05', 9, 'The evidence for atoms', '05-atoms.html', ['pf10', 'pf04'], 3, 'Whole numbers in chemistry, a drop of oil on a pond, trembling dust, and one number found in nine ways: how we know that atoms exist.'],
    ['pf11', 10, 'The structure of the atom', '05b-atom-structure.html', ['pf05'], 3, 'The electron, the tiny nucleus, lines of light and waves of matter: why atoms have the size they have, and why some of them decay.'],
    ['pf12', 11, 'A short history of physics', '06a-history.html', ['pf11'], 3, 'Told through the measurements that changed it: the size of the Sun, eight arcminutes of Mars, the falling Moon, two small clouds, and predictions that waited a century.'],
    ['pf06', 12, 'The map of physics', '06-landscape.html', ['pf12'], 3, 'Which theory holds where, four forces and a handful of particles, what the universe consists of, and the questions nobody can answer yet.'],
  ].map(([id, n, t, f, pre, stage, x]) => ({ id, n, kind: 'physics', course: 'Foundations', t, path: PF + f, pre, stage, ready: true, x, pth: 'pf' }));
  const PF_PATH = { title: 'Foundations of Physics', short: 'Foundations', stages: {
    1: ['Measuring the world', 'What a number with a unit means, and what space, time and mass are operationally.'],
    2: ['Heat and electricity', 'Temperature, entropy, charge and fields: the quantities beyond mechanics.'],
    3: ['Atoms and the whole map', 'How we learned matter is atomic, and how all of physics fits together.'] } };
  /* PHYSICS-FOUNDATIONS:END */
  const LG_MODS = [
    ['lg01', 1, 'Logic: what follows from what', '01-logic.html', [], 'Turn over the right cards, find the hole in an outage report, and see why the order of two small words is worth money.'],
    ['lg02', 2, 'Proof: how to be certain', '02-proof.html', ['lg01'], 'Watch a pattern break at the sixth point, topple dominoes, and prove that something is impossible without trying it.'],
  ].map(([id, n, t, f, pre, x]) => ({ id, n, kind: 'maths', course: 'MA-101', t, path: '02-mathematics/ma-101-logic/' + f, pre, stage: 1, ready: true, x, pth: 'lg' }));
  /* FURTHER-PATHS:BEGIN (maths and physics beyond classical mechanics) */
  const FURTHER_MODS = [...[{"id": "mx01", "n": 1, "kind": "maths", "course": "MA-203", "t": "Probability: conditioning, expectation & the great distributions", "path": "02-mathematics/ma-203-probability/01-probability.html", "pre": ["m06", "m07"], "stage": 1, "ready": true, "x": "Flip a coin ten thousand times, see what a positive medical test really means, and watch the binomial turn into the Poisson law.", "pth": "mx"}, {"id": "mx02", "n": 2, "kind": "maths", "course": "MA-203", "t": "The bell curve, random walks & diffusion", "path": "02-mathematics/ma-203-probability/02-bell-curve-diffusion.html", "pre": ["mx01", "m12"], "stage": 1, "ready": true, "x": "Add up dice until any shape becomes a bell, release 600 random walkers, and meet the averages that never settle.", "pth": "mx"}, {"id": "mx03", "n": 3, "kind": "maths", "course": "MA-112", "t": "Partial differential equations: heat, waves & Laplace", "path": "02-mathematics/ma-112-methods-2/01-pdes.html", "pre": ["m11", "m14", "m20"], "stage": 2, "ready": true, "x": "Melt a temperature profile, pluck a string, let a plate relax, and check Kelvin’s age of the Earth.", "pth": "mx"}], ...[{"id": "mx04", "n": 4, "kind": "maths", "course": "MA-204", "t": "Abstract linear algebra: spaces of functions, operators & uncertainty", "path": "02-mathematics/ma-204-linear-algebra-2/01-abstract-spaces.html", "pre": ["m08", "m10", "m20"], "stage": 3, "ready": true, "x": "Drag one arrow through two grids, find the closest polynomial to any curve, and squeeze a signal until its pitch dissolves.", "pth": "mx"}, {"id": "mx05", "n": 5, "kind": "maths", "course": "MA-112", "t": "Complex analysis: residues, real integrals & flow", "path": "02-mathematics/ma-112-methods-2/02-complex-analysis.html", "pre": ["m03", "m07", "m14"], "stage": 3, "ready": true, "x": "Watch tiny squares land, slide a rubber band among poles, and bend a circle into a wing.", "pth": "mx"}, {"id": "px01", "n": 1, "kind": "physics", "course": "PH-202", "t": "Electric fields & Gauss’s law", "path": "03-physics/electromagnetism/01-electrostatics.html", "pre": ["p03", "m14"], "stage": 1, "ready": true, "x": "Drag charges and draw their field lines, and look inside a charged ball.", "pth": "em"}, {"id": "em01", "n": 2, "kind": "physics", "course": "PH-202", "t": "Potential & conductors", "path": "03-physics/electromagnetism/01b-potential.html", "pre": ["px01", "p19"], "stage": 1, "ready": true, "x": "Draw the map of heights for charges, and see why lightning can’t reach you in a car.", "pth": "em"}, {"id": "em02", "n": 3, "kind": "physics", "course": "PH-202", "t": "Capacitors & dielectrics", "path": "03-physics/electromagnetism/01c-dielectrics.html", "pre": ["em01"], "stage": 1, "ready": true, "x": "Store energy between two plates, and find out what water does to an electric field.", "pth": "em"}, {"id": "em03", "n": 4, "kind": "physics", "course": "PH-202", "t": "Circuits", "path": "03-physics/electromagnetism/01d-circuits.html", "pre": ["em02"], "stage": 2, "ready": true, "x": "Push electrons through a wire, build circuits and watch a capacitor fill up.", "pth": "em"}, {"id": "em04", "n": 5, "kind": "physics", "course": "PH-202", "t": "Magnetic fields", "path": "03-physics/electromagnetism/01e-magnetism.html", "pre": ["em03", "m09"], "stage": 2, "ready": true, "x": "Send charges round in circles, and see magnetism turn into electricity for a moving observer.", "pth": "em"}, {"id": "em05", "n": 6, "kind": "physics", "course": "PH-202", "t": "Induction", "path": "03-physics/electromagnetism/01f-induction.html", "pre": ["em04", "p21"], "stage": 2, "ready": true, "x": "Turn a generator, drop a magnet through a pipe and tune a radio.", "pth": "em"}, {"id": "px02", "n": 7, "kind": "physics", "course": "PH-202", "t": "Maxwell’s equations & light", "path": "03-physics/electromagnetism/02-maxwell-light.html", "pre": ["em05", "mx03"], "stage": 3, "ready": true, "x": "Repair a law that contradicts itself, and watch light come out of it.", "pth": "em"}, {"id": "em06", "n": 8, "kind": "physics", "course": "PH-202", "t": "Radiation, and light in Java", "path": "03-physics/electromagnetism/02b-radiation.html", "pre": ["px02"], "stage": 3, "ready": true, "x": "Shake a charge and see its field lines tear off, then write a program that solves Maxwell’s equations.", "pth": "em"}, {"id": "wo01", "n": 1, "kind": "physics", "course": "PH-203", "t": "Sound", "path": "03-physics/waves-optics/01-sound.html", "pre": ["p16"], "stage": 1, "ready": true, "x": "Build a tone from overtones and listen to it, and overtake your own sound.", "pth": "wo"}, {"id": "wo02", "n": 2, "kind": "physics", "course": "PH-203", "t": "Interference", "path": "03-physics/waves-optics/02-interference.html", "pre": ["wo01"], "stage": 1, "ready": true, "x": "Watch two waves cancel each other, and paint a soap bubble with its own thickness.", "pth": "wo"}, {"id": "wo03", "n": 3, "kind": "physics", "course": "PH-203", "t": "Diffraction", "path": "03-physics/waves-optics/03-diffraction.html", "pre": ["wo02"], "stage": 1, "ready": true, "x": "See why light spreads behind a slit, and how sharply a telescope can see.", "pth": "wo"}, {"id": "wo04", "n": 4, "kind": "physics", "course": "PH-203", "t": "Lenses & instruments", "path": "03-physics/waves-optics/04-lenses.html", "pre": ["wo03"], "stage": 2, "ready": true, "x": "Bend light with glass, build an image, and find out what glasses do.", "pth": "wo"}, {"id": "wo05", "n": 5, "kind": "physics", "course": "PH-203", "t": "Polarisation, colour, and optics in Java", "path": "03-physics/waves-optics/05-polarisation.html", "pre": ["wo04", "px02"], "stage": 2, "ready": true, "x": "Three sunglasses, a rainbow at 42 degrees, and a Java program that adds up light.", "pth": "wo"}, {"id": "px03", "n": 1, "kind": "physics", "course": "PH-501", "t": "Special relativity: space, time & E = mc²", "path": "03-physics/relativity/01-special-relativity.html", "pre": ["px02", "p04"], "stage": 1, "ready": true, "x": "Race two light clocks, send birthday messages between twins, and push an electron toward the speed of light.", "pth": "sr"}, {"id": "px04", "n": 1, "kind": "physics", "course": "PH-302", "t": "Statistical mechanics: counting, the Boltzmann factor & phase transitions", "path": "03-physics/statistical-mechanics/01-statistical-mechanics.html", "pre": ["mx01", "m06"], "stage": 1, "ready": true, "x": "Let 400 atoms share energy fairly and see who gets rich, then cool a magnet of 6,400 spins through its critical point.", "pth": "hs"}, {"id": "px05", "n": 1, "kind": "physics", "course": "PH-401", "t": "Quantum mechanics: amplitudes, Schrödinger’s equation, spin & entanglement", "path": "03-physics/quantum-mechanics/01-quantum-mechanics.html", "pre": ["mx04", "p06"], "stage": 1, "ready": true, "x": "Fire a wave packet at a wall, make an electron slosh in a box, and win a game that no plan can win.", "pth": "qm"}]];
  const FURTHER_PATHS = {
    mx: { title: 'Further Mathematics', short: 'Further Maths', stages: {
      1: ['Chance', 'Reasoning with uncertainty, and why sums of random things always look alike.'],
      2: ['Shapes that change', 'The three equations behind heat, waves and equilibrium.'],
      3: ['Deeper structure', 'Linear algebra without coordinates, and calculus with complex numbers: the language of quantum mechanics.'] } },
    em: { title: 'Electromagnetism', short: 'Electromagnetism', stages: {
      1: ['Charges at rest', 'From the force between two charges to fields, potential and stored energy.'],
      2: ['Currents and magnets', 'Circuits, magnetic fields, and how the two make each other.'],
      3: ['Light', 'What happens when changing fields feed each other, and how light is made.'] } },
    wo: { title: 'Waves & Optics', short: 'Waves', stages: {
      1: ['Waves', 'Sound and light as waves: how they travel, add up and bend.'],
      2: ['Instruments', 'Lenses, telescopes, and light with a direction of its own.'] } },
    sr: { title: 'Relativity', short: 'Relativity', stages: {
      1: ['Space and time', 'What follows if light has the same speed for everybody.'] } },
    hs: { title: 'Heat & Statistics', short: 'Statistics', stages: {
      1: ['Counting', 'How the behaviour of matter follows from the number of possibilities.'] } },
    qm: { title: 'Quantum Mechanics', short: 'Quantum', stages: {
      1: ['Amplitudes', 'The rules of the very small, and how the ordinary world comes out of them.'] } },
  };
  /* FURTHER-PATHS:END */
  COURSE.forEach(m => { m.pth = 'cm'; });
  COURSE.push(...CS_MODS);
  COURSE.push(...PF_MODS);
  COURSE.push(...LG_MODS, ...FURTHER_MODS);
  const PATHS = { cm: { title: 'Classical Mechanics', short: '', stages: STAGES }, ...CS_PATHS, pf: PF_PATH, lg: { title: 'Logic & Proof', short: 'Logic', stages: { 1: ['Reasoning', 'What follows from what, and how to be certain.'] } }, ...FURTHER_PATHS };
  const byId = Object.fromEntries(COURSE.map(m => [m.id, m]));
  const label = m => m.pth === 'cm' ? `${m.kind === 'maths' ? 'Maths' : 'Mechanics'} ${m.n}` : `${PATHS[m.pth].short} ${m.n}`;
  // the module's path in the app: '#learn/cs/db', '#learn/maths/ma-104-linear-algebra'
  const areaId = (document.querySelector('meta[name="lh-area-id"]') || {}).content || '';
  const pathOf = m => `${ROOT}index.html#learn/${m.kind}/${m.kind === 'cs' ? m.pth : areaId || m.path.split('/')[1]}`;
  const levelOf = m => ((PATHS[m.pth].stages || {})[m.stage] || [])[2] || '';

  // ---------------------------------------------------------------- state & XP
  const KEY = 'lh.lessons';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let S = load(); S.xp = S.xp || 0; S.mods = S.mods || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  // Questions that moved when a module was split: [module now, module before, question ids]. What was answered there stays answered.
  const MOVED_Q = [
    ['pf07', 'pf01', 'c2 c4 x2 a2 a6 a8 x3 x4 b1 x6 v2 oly1 oly2 oly3 oly5 oly6 oly8 oly11 oly13'],
    ['pf08', 'pf01', 'mc10 a3 a4 x5 v1 v3 oly4 oly7 oly10 oly12 oly14 oly15'], ['pf08', 'pf07', 'mc10 a3 a4 x5 v1 v3 oly4 oly7 oly10 oly12 oly14 oly15'],
    ['pf09', 'pf02', 'c3 x2 a4 a7 a8 b1 b2 x5 v2 oly4 oly5 oly7 oly12 oly15'],
    ['pf10', 'pf03', 'x1 a3 a4 a5 a6 a7 x3 x4 b1 x5 v1 v2 v3 oly1 oly2 oly3 oly4 oly5 oly6 oly7 oly8 oly10 oly13 oly14'],
    ['pf11', 'pf05', 'c3 c4 c5 x2 a3 a4 a5 a6 a8 x3 x4 b2 x5 v1 v2 v3 oly1 oly2 oly3 oly4 oly5 oly6 oly8 oly9 oly10 oly12 oly13 oly14 oly15'],
    ['pf12', 'pf06', 'x3 oly2 oly10'],
    ['p17', 'p01', 'c3 c4 mc4 mc5 a1 a5 a6 x2 x4 d3 d4 b1 b2 d5 d6 v2 oly1 oly2 oly6 oly7 oly8 oly12 oly13'],
    ['p18', 'p02', 'c1 c4 d1 a1 a3 a5 x3 d3 d4 b1 xb d5 d6 v1 v2 oly1 oly2 oly3 oly4 oly5 oly6 oly7 oly10 oly12 oly14 oly15'],
    ['p19', 'p03', 'd2 a1 a2 a5 d6 oly8 oly13 oly15'],
    ['p20', 'p05', 'c3 mc10 a3 x1 d3 d6 v2 oly5 oly7 oly9 oly10 oly13 oly15'],
    ['p21', 'p06', 'x3 d3 d5 v1 oly11 oly12 oly13 oly14 oly15'],
    ['p22', 'p07', 'c3 a3 a4 a5 d3 d4 xb d5 d6 v1 oly8 oly9 oly10 oly15'],
    ['p23', 'p08', 'c3 a3 a4 d3 d5 d6 oly2 oly5 oly6 oly8'],
    ['p24', 'p09', 'mc10 a3 a4 a5 d4 d6 v2 oly4 oly6 oly7 oly8 oly10 oly11 oly12 oly13 oly15'],
    ['p25', 'p10', 'c2 c3 d1 d2 a1 a2 a3 a4 x2 x3 x4 d4 b1 xb d5 d6 v1 oly1 oly2 oly3 oly6 oly8 oly11 oly12 oly13 oly14 oly15'],
    ['p26', 'p15', 'a4 a5 d4 d5 d6 oly2 oly8 oly9 oly10 oly11 oly12 oly13'],
    ['em01', 'px01', 'c3 a4 x1 x3 b1 oly1 oly3 oly5 oly6 oly11 oly12 oly14 oly15'],
    ['em02', 'px01', 'mc7 x2 x4 b2 v2 oly4 oly7 oly8 oly13'],
    ['em04', 'px02', 'c1 c2 mc2 mc10 a2 x1 b2 oly5 oly6 oly11'],
    ['em05', 'px02', 'c3 mc4 x2 v1 oly1 oly2 oly3 oly7 oly8 oly9 oly10 oly14 oly15'],
  ];
  for (const [to, from, ids] of MOVED_Q) {
    const a = S.mods[from]; if (!a) continue;
    for (const id of ids.split(' ')) {
      const k = 'prob:' + id, on = a.got && a.got[k], part = a.part && a.part[id]; if (!on && !part) continue;
      const b = S.mods[to] = S.mods[to] || { xp: 0, got: {}, quiz: 0, mastered: false };
      if (on) { b.got[k] = 1; delete a.got[k]; }
      if (part) { (b.part = b.part || {})[id] = part; delete a.part[id]; }
    }
  }
  const LEVELS = ['Novice', 'Apprentice', 'Calculator', 'Derivator', 'Integrator', 'Analyst', 'Mechanician', 'Lagrangian', 'Hamiltonian', 'Laureate'];
  const rankOf = xp => { let n = 0; while (xp >= 150 * (n + 1) * (n + 2) / 2) n++; return n; };   // 150, 450, 900, …
  const MOD = (document.querySelector('meta[name="lh-module"]') || {}).content || null;
  const ms = id => (S.mods[id] = S.mods[id] || { xp: 0, got: {}, quiz: 0, mastered: false });
  function award(key, pts, why) {
    if (!MOD) return;
    const m = ms(MOD);
    if (m.got[key]) return false;
    m.got[key] = 1; m.xp += pts; S.xp += pts; save();   // progress is tracked silently (no points shown)
    document.dispatchEvent(new CustomEvent('lh:award', { detail: { mod: MOD, key } }));   // me.js counts answered questions per day
    return true;
  }
  let toastT, toastQ = Promise.resolve();
  function toast(msg) {
    toastQ = toastQ.then(() => new Promise(res => {
      let t = $('.toast'); if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
      t.textContent = msg; t.classList.add('on'); clearTimeout(toastT);
      toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(res, 250); }, 1300);
    }));
  }
  function paintXP() {
    return;
    const c = $('.xpchip'); if (!c) return;
    const lv = rankOf(S.xp);
    c.innerHTML = `<i>★ ${S.xp.toLocaleString()}</i><span class="lv">Lv ${lv + 1} · ${LEVELS[Math.min(lv, LEVELS.length - 1)]}</span>`;
  }

  // ---------------------------------------------------------------- page chrome
  function chrome() {
    const track = (document.querySelector('meta[name="lh-track"]') || {}).content || 'physics';
    const meta = n => (document.querySelector(`meta[name="${n}"]`) || {}).content || '', me = MOD && byId[MOD];
    document.documentElement.style.setProperty('--c', window.LOOK && me ? LOOK.cat(LOOK.module(MOD, track, meta('lh-area-id'), me.stage)).c : `var(--${track})`);   // the module's category colour, as in the app
    // back to this lesson's path in the app
    const back = me ? pathOf(me) : `${ROOT}index.html#learn`, area = meta('lh-area').replace(/^[A-Z]{2}-\d+ · /, '');
    const bar = h('div', { class: 'lbar' }, `<a class="back" href="${back}"><b>${(me && me.kind === 'cs' ? PATHS[me.pth].title : area) || 'Learn'}</b></a><span class="sp"></span>
      <i class="lprog"></i>`);
    const kick = $('.kicker'); if (kick && me) kick.textContent = me.kind === 'cs' ? `${label(me)} · ${PATHS[me.pth].title}${levelOf(me) ? ', ' + levelOf(me) : ''}` : me.pth === 'cm' ? kick.textContent : `${label(me)} · ${PATHS[me.pth].stages[me.stage][0]}`;
    document.body.prepend(h('div', { class: 'edge', 'aria-hidden': 'true' }), bar);      // see theme.css
    paintXP();
    addEventListener('scroll', () => { const max = document.documentElement.scrollHeight - innerHeight; $('.lprog').style.width = (max > 0 ? 100 * scrollY / max : 0) + '%'; }, { passive: true });
    viewMenu(); focusButtons(); contents();
  }

  // ---------------------------------------------------------------- text size, and the place in the text
  // The line you are reading stays where it is when the text gets another size or width.
  let line = null;
  const mark = () => {
    line = null; if (scrollY < 40) return; const m = $('main').getBoundingClientRect(), y = $('.lbar').offsetHeight + 40;
    for (let d = 0; d < 160; d += 16) { const e = document.elementsFromPoint(m.left + m.width / 2, y + d).find(x => x.closest('main')); if (e && e.tagName !== 'MAIN' && !e.matches('section.part')) { const r = e.getBoundingClientRect(); line = { e, f: (y + d - r.top) / (r.height || 1), y: y + d }; return; } }
  };
  const back = () => { if (!line || !line.e.isConnected) return; const r = line.e.getBoundingClientRect(); scrollBy({ top: r.top + line.f * r.height - line.y, behavior: 'instant' }); };
  function textSize(n) {
    if (n === LOOK.step()) return; mark(); LOOK.set({ size: n }); document.dispatchEvent(new CustomEvent('lh:size')); back(); dispatchEvent(new Event('resize'));      // simulations redraw on resize
  }
  // ---------------------------------------------------------------- focus mode: nothing but the text and the notepad
  // On a computer it is full screen as well. Not on an iPad: Safari's full screen closes at every downward swipe, which no page can stop,
  // and this page is made of swipes and pen strokes. There our bars go; the Home Screen app has none of Safari's in the first place.
  const IOS = CSS.supports('-webkit-touch-callout', 'none'), SCREEN = s => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${s}"/></svg>`;
  const focus = {
    icon: { on: SCREEN('M9.5 4.5v5h-5M14.5 4.5v5h5M9.5 19.5v-5h-5M14.5 19.5v-5h5'), off: SCREEN('M4.5 9V4.5H9M19.5 9V4.5H15M4.5 15v4.5H9M19.5 15v4.5H15') },
    on: () => document.body.classList.contains('focus'),
    set(on) {
      if (on === focus.on()) return; mark(); document.body.classList.toggle('focus', on); document.body.classList.remove('toc-open');
      try { on ? sessionStorage.setItem('lh.focus', '1') : sessionStorage.removeItem('lh.focus'); } catch {}
      for (const n of ['lh:focus', 'lh:room']) document.dispatchEvent(new CustomEvent(n)); back(); dispatchEvent(new Event('resize'));
      const page = document.documentElement; if (!IOS) { if (on && page.requestFullscreen && !document.fullscreenElement) page.requestFullscreen().catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
      if (on && IOS && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches) try { if (!localStorage.getItem('lh.focus.tip')) { localStorage.setItem('lh.focus.tip', '1'); if (window.ME) ME.toast('To lose Safari’s bars too, open the Learning Hub from your Home Screen', '', null, 6500); } } catch {}
    },
  };
  function focusButtons() {
    const b = h('button', { type: 'button', class: 'foc-b', 'aria-label': 'Focus mode' }, focus.icon.off), x = h('button', { type: 'button', class: 'foc-x', 'aria-label': 'Leave focus mode' }, focus.icon.on);
    $('.lbar').append(b); document.body.append(x); b.onclick = () => focus.set(true); x.onclick = () => focus.set(false);
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) focus.set(false); });      // Esc, or the browser's own way out
    addEventListener('keydown', e => { if (e.key === 'Escape' && focus.on() && !$('.pd-m:not([hidden]),.pd.full,.pd.col') && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) focus.set(false); });
  }

  function viewMenu() {
    if (!window.LOOK || !LOOK.fs) return;
    const b = h('button', { type: 'button', class: 'vb', 'aria-label': 'Text size and layout', 'aria-expanded': 'false', 'aria-controls': 'view' }, 'Aa');
    const w = h('div', { class: 'vw', id: 'view', hidden: '' }, `<small>Text size</small><div class="seg"><button type="button" data-ts="-1" aria-label="Smaller text" style="font-size:14px">A</button><output aria-live="polite"></output><button type="button" data-ts="1" aria-label="Larger text" style="font-size:21px">A</button></div><button type="button" class="foc-r">${focus.icon.off}<span>Focus mode</span></button>`);
    $('.foc-r', w).onclick = () => { show(false); focus.set(true); };
    $('.lbar').append(b, w);
    const paint = () => { const s = LOOK.step(); $('output', w).textContent = Math.round(100 * LOOK.fs()) + '%'; $('[data-ts="-1"]', w).disabled = s <= LOOK.MIN; $('[data-ts="1"]', w).disabled = s >= LOOK.MAX; };
    const show = on => { w.hidden = !on; b.setAttribute('aria-expanded', on); if (on) paint(); };
    b.onclick = () => show(w.hidden);
    w.addEventListener('click', e => { const t = e.target.closest('[data-ts]'); if (t) textSize(LOOK.step() + +t.dataset.ts); });
    document.addEventListener('lh:size', paint); addEventListener('pointerdown', e => { if (!w.hidden && !w.contains(e.target) && !b.contains(e.target)) show(false); }, true);
    addEventListener('keydown', e => { if (e.key === 'Escape' && !w.hidden) { show(false); b.focus({ preventScroll: true }); } });
  }

  // ---------------------------------------------------------------- contents: a side panel on wide screens, a sheet on phones
  const plain = el => { const c = el.cloneNode(true); $$('.katex-mathml,button', c).forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
  function contents() {
    const parts = $$('section.part[id]'); if (!parts.length || $('.toc')) return;
    const me = MOD && byId[MOD], seen = () => (MOD && S.mods[MOD] && S.mods[MOD].seen) || {};
    // headings and simulations inside a section become its sub-entries
    const subs = parts.map((p, n) => p.id === 'problems' ? [] : $$('h3, .sim .st > b', p).filter(x => !x.closest('.pset,details')).map((x, k) => {
      const sim = !x.matches('h3'), el = sim ? x.closest('.sim') : x; if (!el.id) el.id = `${p.id}-${k + 1}`; el.style.scrollMarginTop = 'calc(var(--bar) + 11px)';
      return { id: el.id, el, t: plain(x), sim };
    }));
    const name = p => p.dataset.short || plain(p.querySelector('h2') || p);
    const rows = parts.map((p, i) => `<li data-i="${i}"><div class="tr"><a href="#${p.id}"><i>${i + 1}</i><span>${name(p)}${p.hasAttribute('data-open') ? '<i class="dm" aria-hidden="true"></i>' : ''}</span></a>${subs[i].length ? `<button type="button" class="tx" aria-expanded="false" aria-label="Show what’s in ${name(p).replace(/"/g, '')}"></button>` : ''}</div>${subs[i].length ? `<ul>${subs[i].map(s => `<li><a href="#${s.id}"${s.sim ? ' class="sm"' : ''}>${s.t}</a></li>`).join('')}</ul>` : ''}</li>`).join('');
    const L = me ? COURSE.filter(x => x.pth === me.pth && x.ready) : [], k = L.indexOf(me), pv = L[k - 1], nx = me && L[k + 1];
    const mod = m => `<li><a href="${ROOT}notes/${m.path}"${m === me ? ' aria-current="page"' : ''}><i>${statusOf(m) === 'mastered' ? '✓' : m.pth === 'cm' ? (m.kind === 'maths' ? 'M' : 'P') + m.n : m.n}</i><span>${m.t}</span></a></li>`;
    const side = h('aside', { class: 'toc', id: 'toc', 'aria-label': 'Contents' }, `<div class="th"><b>Contents</b><button type="button" class="tc" aria-label="Close contents"></button></div>
      <p class="tp"><span></span><i><u></u></i></p><ol class="ts">${rows}</ol>
      ${me ? `<details class="tm"><summary>All ${L.length} modules in ${PATHS[me.pth].title}</summary><ol>${L.map(mod).join('')}</ol></details><p class="tl"><a href="${pathOf(me)}">All modules</a>${nx ? `<a class="nx" href="${ROOT}notes/${nx.path}">Next module</a>` : ''}</p>` : ''}`);
    const back = h('div', { class: 'tb' }), btn = h('button', { type: 'button', class: 'tbtn', 'aria-controls': 'toc', 'aria-expanded': 'false' }, '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 5h10M7 10h10M7 15h10M3 5h.01M3 10h.01M3 15h.01"/></svg><span></span>');
    $('.lbar').append(btn); document.body.append(back, side); document.body.classList.add('has-toc');
    // the side panel needs 1180 px beside the notepad (engine/pad.js sets --padw)
    const wide = { matches: false }, room = () => { const w = innerWidth - (parseFloat(document.documentElement.style.getPropertyValue('--padw')) || 0) >= 1180 && !focus.on(); if (w === wide.matches) return; wide.matches = w; document.body.classList.toggle('toc-side', w); document.body.classList.remove('toc-open'); if (cur >= 0) paintBtn(); };
    const li = $$('.ts>li', side);
    let cur = -1, sub = '', hid = false; try { hid = localStorage.getItem('lh.toc') === '0'; } catch {}
    const shown = () => wide.matches ? !hid : document.body.classList.contains('toc-open');
    const paintBtn = () => { document.body.classList.toggle('toc-hid', hid); btn.setAttribute('aria-expanded', shown()); side.inert = !shown(); $('span', btn).textContent = `${cur + 1} / ${parts.length}`; btn.setAttribute('aria-label', `Contents, section ${cur + 1} of ${parts.length}`); };
    const open = on => {
      if (wide.matches) { hid = !on; try { localStorage.setItem('lh.toc', on ? '1' : '0'); } catch {} paintBtn(); return; }
      document.body.classList.toggle('toc-open', on); paintBtn();
      if (on) { li[cur] && li[cur].scrollIntoView({ block: 'center' }); $('.tc', side).focus({ preventScroll: true }); } else btn.focus({ preventScroll: true });
    };
    btn.onclick = () => open(!shown()); back.onclick = () => open(false); $('.tc', side).onclick = () => open(false);
    addEventListener('keydown', e => { if (e.key === 'Escape' && !wide.matches && shown()) open(false); });
    addEventListener('resize', room); document.addEventListener('lh:room', room); room();
    side.addEventListener('click', e => {
      const x = e.target.closest('.tx'); if (x) { const l = x.closest('li'), on = l.classList.toggle('op'); x.setAttribute('aria-expanded', on); return; }
      if (e.target.closest('.ts a') && !wide.matches) { document.body.classList.remove('toc-open'); paintBtn(); }
    });
    const marks = () => { const s = seen(), d = parts.filter(p => s[p.id]).length; li.forEach((l, i) => l.classList.toggle('done', !!s[parts[i].id] && i !== cur)); $('.tp span', side).textContent = `${d} of ${parts.length} sections opened`; $('.tp u', side).style.width = 100 * d / parts.length + '%'; };
    const spy = () => {
      const eye = (innerHeight - (parseFloat(document.documentElement.style.getPropertyValue('--padh')) || 0)) * 0.3;      // what the notepad covers doesn't count
      let c = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < eye) c = i; });
      if (innerHeight + scrollY > document.documentElement.scrollHeight - 4) c = parts.length - 1;
      let s = ''; for (const x of subs[c]) if (x.el.getBoundingClientRect().top < eye) s = x.id;
      if (c !== cur) {
        if (li[cur]) { li[cur].classList.remove('on'); $('a', li[cur]).removeAttribute('aria-current'); }
        cur = c; li[c].classList.add('on'); $('a', li[c]).setAttribute('aria-current', 'true');
        if (wide.matches) { const a = li[c].offsetTop; if (a < side.scrollTop + 90 || a > side.scrollTop + side.clientHeight - 120) side.scrollTop = a - side.clientHeight / 3; }
        if (MOD && scrollY > 200) { const m = ms(MOD); m.seen = m.seen || {}; m.seen[parts[c].id] = 1; m.at = parts[c].id; save(); }
        marks(); paintBtn();
      }
      if (s !== sub) { sub = s; $$('ul a', side).forEach(a => a.classList.toggle('on', a.hash === '#' + s)); }
    };
    // come back to where you stopped
    const at = MOD && S.mods[MOD] && S.mods[MOD].at, ai = parts.findIndex(p => p.id === at);
    if (ai > 0 && !location.hash && !S.mods[MOD].mastered) { const m = $('.meta') || $('.lede'); if (m) m.after(h('p', { class: 'resume' }, `<a href="#${at}">Continue at ${ai + 1} · ${name(parts[ai])}</a>`)); }
    let tick = 0; addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; spy(); }); }, { passive: true });
    spy(); marks(); paintBtn();
    // previous and next module at the end of the page
    if (pv || nx) $('main').append(h('nav', { class: 'pn', 'aria-label': 'Previous and next module' }, [[pv, 'Previous'], [nx, 'Next']].map(([m, w]) => m ? `<a class="${w.toLowerCase()}" href="${ROOT}notes/${m.path}"><small>${w} · ${label(m)}</small><b>${m.t}</b></a>` : '<span></span>').join('')));
  }

  // ---------------------------------------------------------------- step-by-step derivations
  function steps() {
    $$('.steps').forEach((box, bi) => {
      const st = $$(':scope > .step', box); if (st.length < 2) return;
      const id = box.dataset.id || 'd' + bi;
      const done = MOD && S.mods[MOD] && S.mods[MOD].got['steps:' + id];
      let shown = done ? st.length : 1;
      const ctl = h('div', { class: 'row' });
      const next = h('button', { class: 'btn pri', type: 'button' }), all = h('button', { class: 'btn ghost', type: 'button' }, 'Show all');
      ctl.append(next, all); box.after(ctl);
      const paint = () => {
        st.forEach((s, i) => s.classList.toggle('hide', i >= shown));
        next.textContent = shown < st.length ? `Next step (${shown}/${st.length})` : 'Derivation complete';
        next.disabled = shown >= st.length; all.hidden = shown >= st.length;
        if (shown >= st.length) award('steps:' + id, 10, 'derivation');
      };
      next.onclick = () => { shown++; paint(); };
      all.onclick = () => { shown = st.length; paint(); };
      paint();
    });
  }

  // ---------------------------------------------------------------- answer checking
  // Accepts numbers and simple expressions: 2*pi/3, sqrt(2)*9.8, 1.2e3, 3^2, ln(2)
  function num(s) {
    s = String(s).trim().toLowerCase().replace(/×/g, '*').replace(/−/g, '-').replace(/,/g, '').replace(/π/g, 'pi').replace(/\^/g, '**');
    // log = natural log (as in mathematics); log10 and log2 for the others
    const FN = ['pi', 'sqrt', 'cbrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'ln', 'log', 'log10', 'log2', 'exp', 'abs', 'e'];
    const VAL = [Math.PI, Math.sqrt, Math.cbrt, Math.sin, Math.cos, Math.tan, Math.asin, Math.acos, Math.atan, Math.sinh, Math.cosh, Math.tanh, Math.asinh, Math.acosh, Math.atanh, Math.log, Math.log, Math.log10, Math.log2, Math.exp, Math.abs, Math.E];
    if (!s || !/^[0-9+\-*/().\se]*$/.test(s.replace(/\b(pi|sqrt|cbrt|asinh|acosh|atanh|sinh|cosh|tanh|asin|acos|atan|sin|cos|tan|ln|log10|log2|log|exp|abs)\b/g, ''))) return NaN;
    try {
      const f = new Function(...FN, `return (${s});`);
      const v = f(...VAL);
      return typeof v === 'number' ? v : NaN;
    } catch { return NaN; }
  }
  // Every question is multiple choice. A wrong pick opens the hint and leaves a second try; after that the answer is shown.
  // A long problem (.multi) is a row of such questions (.qp), one after the other; what you did so far is remembered.
  // One set, from easier to harder: data-tier gives the order and isn't shown.
  const TIER = { core: 20, hard: 50, adv: 100, oly: 150 }, HEAD = { adv: 'Advanced problems', oly: 'Olympiad level' };
  const say = (box, cls, msg) => { let f = box.querySelector(':scope>.fb'); if (!f) { f = h('p', { class: 'fb', 'aria-live': 'polite' }); box.querySelector(':scope>.opts').after(f); } f.className = 'fb ' + cls; f.textContent = msg; };
  function choices(box, hint, done) {
    const ul = box.querySelector(':scope>ul'), items = $$('li', ul), nums = ul.classList.contains('n');
    if (ul.classList.contains('many')) return several(box, ul, items, hint, done);
    const opts = h('div', { class: 'opts' + (nums && items.every(li => li.textContent.replace(/\\[a-z]+|[{}$\\ ]/gi, '').length < 15) ? ' two' : ''), role: 'group', 'aria-label': 'Answers' });
    let tries = 0;
    const end = (ok, quiet) => {
      box.classList.add('answered'); box.dataset.ok = ok ? 1 : 0;
      $$('.opt', opts).forEach(x => { x.disabled = true; if (x._ok) x.classList.add('right'); });
      if (!quiet) { say(box, ok ? 'ok' : 'no', ok ? (tries > 1 ? 'Right on the second try.' : 'Right.') : items.length > 2 ? 'Not this time. The right answer is marked.' : 'No, it’s the other one.'); done(ok); }
    };
    items.forEach((li, i) => {
      const b = h('button', { class: 'opt', type: 'button' }, `<b>${'ABCDEF'[i]}</b><span>${li.innerHTML}</span>`); b._ok = li.hasAttribute('data-correct');
      b.onclick = () => {
        if (box.classList.contains('answered')) return;
        tries++;
        if (b._ok) return end(true);
        b.classList.add('wrong'); b.disabled = true;
        if (tries > 1 || items.length < 3) return end(false);
        if (hint && !hint.open) { hint.open = true; say(box, 'no', 'Not quite. Have a look at the hint and try once more.'); } else say(box, 'no', 'Not quite. One more try.');
      };
      opts.append(b);
    });
    ul.replaceWith(opts);
    return { end, reset() { tries = 0; box.classList.remove('answered'); delete box.dataset.ok; $$('.opt', opts).forEach(x => { x.disabled = false; x.classList.remove('right', 'wrong'); }); const f = box.querySelector(':scope>.fb'); if (f) f.remove(); } };
  }
  // One or more answers are right (ul.many): pick them, then check. Only the whole choice counts, and a wrong one doesn't say which part is wrong.
  function several(box, ul, items, hint, done) {
    const opts = h('div', { class: 'opts many', role: 'group', 'aria-label': 'Answers, one or more are right' }), check = h('button', { class: 'btn check', type: 'button', disabled: '' }, 'Check');
    let tries = 0;
    const bs = items.map((li, i) => {
      const b = h('button', { class: 'opt', type: 'button', 'aria-pressed': 'false' }, `<b>${'ABCDEF'[i]}</b><span>${li.innerHTML}</span>`); b._ok = li.hasAttribute('data-correct');
      b.onclick = () => { b.setAttribute('aria-pressed', String(b.classList.toggle('on'))); check.disabled = !bs.some(x => x.classList.contains('on')); };
      opts.append(b); return b;
    });
    const end = (ok, quiet) => {
      box.classList.add('answered'); box.dataset.ok = ok ? 1 : 0; check.hidden = true;
      bs.forEach(x => { x.disabled = true; if (x._ok) x.classList.add('right'); else if (x.classList.contains('on')) x.classList.add('wrong'); if (x._ok && !ok && !x.classList.contains('on')) x.classList.add('missed'); });
      if (!quiet) { say(box, ok ? 'ok' : 'no', ok ? (tries > 1 ? 'Right on the second try.' : 'Right.') : 'Not this time. The right answers are marked.'); done(ok); }
    };
    check.onclick = () => {
      tries++;
      if (bs.every(b => b._ok === b.classList.contains('on'))) return end(true);
      if (tries > 1) return end(false);
      if (hint && !hint.open) { hint.open = true; say(box, 'no', 'Not the right combination. Have a look at the hint and try once more.'); } else say(box, 'no', 'Not the right combination. One more try.');
    };
    ul.before(h('p', { class: 'multi-note' }, 'One or more answers are right.'));
    ul.replaceWith(opts); opts.after(check);
    return { end, reset() { tries = 0; box.classList.remove('answered'); delete box.dataset.ok; check.hidden = false; check.disabled = true; bs.forEach(x => { x.disabled = false; x.classList.remove('right', 'wrong', 'missed', 'on'); x.setAttribute('aria-pressed', 'false'); }); const f = box.querySelector(':scope>.fb'); if (f) f.remove(); } };
  }
  function problems() {
    let n = 0; const seen = {};
    $$('.pset .prob').forEach(p => {
      n++;
      const id = p.dataset.id || 'p' + n, tier = TIER[p.dataset.tier] ? p.dataset.tier : 'core', pts = TIER[tier], key = 'prob:' + id, m = MOD && ms(MOD);
      if (HEAD[tier] && !seen[tier]) { seen[tier] = 1; p.before(h('h3', { class: 'adv', id: 'set-' + tier }, HEAD[tier])); }
      p.id = 'q-' + id;
      const body = h('div', { class: 'pb' }); while (p.firstChild) body.append(p.firstChild);
      const head = h('button', { class: 'ph', type: 'button', 'aria-expanded': 'true' }, `<b>Question ${n}${p.dataset.title ? ' · ' + p.dataset.title.replace(/</g, '&lt;') : ''}</b>`);
      const fold = on => { p.classList.toggle('folded', on); head.setAttribute('aria-expanded', String(!on)); };
      head.onclick = () => { if (p.classList.contains('solved')) fold(!p.classList.contains('folded')); };
      p.append(head, body);
      const hint = body.querySelector(':scope>.reveal'); if (hint) hint.querySelector('summary').textContent = 'Hint';
      const solved = () => { award(key, pts, 'question'); p.classList.add('solved'); if (m.part) delete m.part[id]; save(); progress(); };
      const again = reset => { const b = h('button', { class: 'btn ghost again', type: 'button' }, 'Try again'); b.onclick = () => { b.remove(); if (hint) hint.open = false; reset(); }; body.append(b); };
      const was = m && m.got[key];
      if (!p.classList.contains('multi')) {
        const c = choices(body, hint, ok => ok ? solved() : again(c.reset));
        if (was) { p.classList.add('solved'); c.end(true, true); fold(true); }
        return;
      }
      const qs = $$(':scope>.qp', body), after = $$(':scope>.take,:scope>.ex', body), res = [], bar = h('div', { class: 'qbar', 'aria-hidden': 'true' }, qs.map(() => '<i></i>').join(''));
      qs[0].before(bar);
      const allow = qs.length > 7 ? 2 : qs.length > 3 ? 1 : 0, note = h('p', { class: 'qsum', 'aria-live': 'polite' });
      const show = () => { qs.forEach((q, i) => { q.hidden = i > res.length; }); after.forEach(e => { e.hidden = res.length < qs.length; }); [...bar.children].forEach((e, i) => { e.className = i < res.length ? (res[i] ? 'ok' : 'no') : i === res.length ? 'now' : ''; }); };
      const finish = quiet => {
        const right = res.filter(Boolean).length, ok = qs.length - right <= allow;
        note.textContent = `${right} of ${qs.length} right.` + (ok ? '' : ` ${qs.length - allow} are needed.`); body.append(note);
        if (ok) { if (!quiet) solved(); } else again(() => { note.remove(); res.length = 0; cs.forEach(c => c.reset()); if (m && m.part) { delete m.part[id]; save(); } show(); });
      };
      const cs = qs.map((q, i) => {
        q.prepend(h('p', { class: 'qn' }, `Part ${i + 1} of ${qs.length}`));
        return choices(q, hint, ok => { res[i] = ok ? 1 : 0; if (m) { (m.part = m.part || {})[id] = res.slice(); save(); } show(); if (res.length === qs.length) finish(); });
      });
      const old = was ? qs.map(() => 1) : ((m && m.part && m.part[id]) || []).slice(0, qs.length);
      old.forEach((ok, i) => { res[i] = ok; cs[i].end(!!ok, true); });
      show(); if (was) { p.classList.add('solved'); fold(true); } else if (old.length === qs.length) finish(true);
    });
    const at = () => { const e = /^#q-/.test(location.hash) && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (e && e.classList.contains('folded')) e.querySelector('.ph').click(); };
    at(); addEventListener('hashchange', at);
  }

  // ---------------------------------------------------------------- learning path
  const statusOf = m => {
    const st = S.mods[m.id];
    if (st && st.mastered) return 'mastered';
    if (!m.ready) return 'soon';
    if (m.pre.some(p => !(S.mods[p] && S.mods[p].mastered))) return 'locked';
    return st && st.xp ? 'progress' : 'open';
  };
  const nextOf = m => { const P = COURSE.filter(x => x.pth === m.pth), i = P.indexOf(m); return P.slice(i + 1).find(x => statusOf(x) !== 'mastered') || null; };
  function nextBox() {
    const el = $('#lh-next'); if (!el || !MOD) return;
    const me = byId[MOD]; if (!me) return;
    const uses = COURSE.filter(m => m.pre.includes(MOD) && m.ready);
    const place = m => (m.kind === 'cs' ? `${PATHS[m.pth].title} ${m.n}${levelOf(m) ? ', ' + levelOf(m) : ''}` : label(m));
    el.innerHTML = (uses.length ? `<h2>Where this leads</h2><ul class="lk">${uses.map(m => `<li><a href="${ROOT}notes/${m.path}">${m.t}<small>${place(m)}</small></a></li>`).join('')}</ul>` : '') +
      `<p class="all"><a href="${pathOf(me)}">All modules of this path</a></p>`;
  }

  // ---------------------------------------------------------------- simulation toolkit
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const COL = () => ({ ink: css('--ink'), text: css('--text'), mute: css('--mute'), dim: css('--dim'), line: 'rgba(255,255,255,.08)', line2: 'rgba(255,255,255,.18)', physics: css('--physics'), maths: css('--maths'), good: css('--good'), bad: css('--bad'), xp: css('--xp'), violet: css('--h-violet'), cyan: css('--h-cyan'), pink: css('--h-pink') });

  // A canvas sized to its container with a math-coordinate view. Returns helpers.
  function stage(canvas, { aspect = 0.6, view = [-1, 1, -1, 1], pad = 28, equal = false } = {}) {
    const ctx = canvas.getContext('2d');
    const g = { ctx, canvas, W: 0, H: 0, z: 1, view: view.slice(), pad, equal, C: COL() };
    g.resize = () => {
      // it grows with the text: everything is drawn in pixels of the default size, z of the real ones each
      const z = g.z = window.LOOK ? LOOK.fs() : 1, w = canvas.parentElement.clientWidth / z, hgt = Math.round(Math.max(220, Math.min(520, w * aspect)));
      const dpr = Math.min(2, devicePixelRatio || 1) * z;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); canvas.style.height = hgt * z + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); g.W = w; g.H = hgt;
      if (g.equal) { // keep x and y scales equal by widening the narrower range
        const [x0, x1, y0, y1] = g.view0 || (g.view0 = g.view.slice());
        const sx = (w - 2 * pad) / (x1 - x0), sy = (hgt - 2 * pad) / (y1 - y0), s = Math.min(sx, sy);
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (w - 2 * pad) / s / 2, hy = (hgt - 2 * pad) / s / 2;
        g.view = [cx - hx, cx + hx, cy - hy, cy + hy];
      }
    };
    g.setView = v => { g.view = v.slice(); g.view0 = v.slice(); g.resize(); };
    g.X = x => g.pad + (x - g.view[0]) / (g.view[1] - g.view[0]) * (g.W - 2 * g.pad);
    g.Y = y => g.H - g.pad - (y - g.view[2]) / (g.view[3] - g.view[2]) * (g.H - 2 * g.pad);
    // from a place on the screen, in real pixels from the canvas's corner
    g.ix = px => g.view[0] + (px / g.z - g.pad) / (g.W - 2 * g.pad) * (g.view[1] - g.view[0]);
    g.iy = py => g.view[2] + (g.H - g.pad - py / g.z) / (g.H - 2 * g.pad) * (g.view[3] - g.view[2]);
    g.clear = () => { ctx.clearRect(0, 0, g.W, g.H); };
    g.grid = (dx = 1, dy = 1, { labels = true, xl = '', yl = '' } = {}) => {
      const [x0, x1, y0, y1] = g.view; ctx.lineWidth = 1;
      ctx.strokeStyle = g.C.line; ctx.beginPath();
      for (let x = Math.ceil(x0 / dx) * dx; x <= x1 + 1e-9; x += dx) { ctx.moveTo(g.X(x), g.Y(y0)); ctx.lineTo(g.X(x), g.Y(y1)); }
      for (let y = Math.ceil(y0 / dy) * dy; y <= y1 + 1e-9; y += dy) { ctx.moveTo(g.X(x0), g.Y(y)); ctx.lineTo(g.X(x1), g.Y(y)); }
      ctx.stroke();
      ctx.strokeStyle = g.C.line2; ctx.beginPath();
      if (y0 <= 0 && y1 >= 0) { ctx.moveTo(g.X(x0), g.Y(0)); ctx.lineTo(g.X(x1), g.Y(0)); }
      if (x0 <= 0 && x1 >= 0) { ctx.moveTo(g.X(0), g.Y(y0)); ctx.lineTo(g.X(0), g.Y(y1)); }
      ctx.stroke();
      if (labels) {
        ctx.fillStyle = g.C.dim; ctx.font = '11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const yb = y0 <= 0 && y1 >= 0 ? 0 : y0;
        for (let x = Math.ceil(x0 / dx) * dx; x <= x1 + 1e-9; x += dx) if (Math.abs(x) > 1e-9) ctx.fillText(+x.toFixed(3), g.X(x), Math.min(g.H - 14, g.Y(yb) + 4));
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        const xb = x0 <= 0 && x1 >= 0 ? 0 : x0;
        for (let y = Math.ceil(y0 / dy) * dy; y <= y1 + 1e-9; y += dy) if (Math.abs(y) > 1e-9) ctx.fillText(+y.toFixed(3), Math.max(26, g.X(xb) - 4), g.Y(y));
        ctx.fillStyle = g.C.mute; ctx.font = '12px Inter,sans-serif';
        if (xl) { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(xl, g.W - 6, g.Y(yb) - 4); }
        if (yl) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(yl, g.X(xb) + 6, 6); }
      }
    };
    g.fn = (f, color, { w = 2.5, from = g.view[0], to = g.view[1], dash = null } = {}) => {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      let pen = false; const N = Math.max(200, g.W);
      for (let i = 0; i <= N; i++) {
        const x = from + (to - from) * i / N, y = f(x);
        if (!isFinite(y) || Math.abs(y) > 1e6) { pen = false; continue; }
        pen ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y)); pen = true;
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    g.path = (pts, color, { w = 2.5, dash = null, close = false, fill = null } = {}) => {
      if (!pts.length) return;
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y)));
      if (close) ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    g.dot = (x, y, color, r = 5) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(g.X(x), g.Y(y), r, 0, 7); ctx.fill(); };
    g.ring = (x, y, color, r = 9) => { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.X(x), g.Y(y), r, 0, 7); ctx.stroke(); };
    g.arrow = (x, y, vx, vy, color, text, { w = 2.5, px = false } = {}) => {   // vector from (x,y); px: (vx,vy) given in pixels
      const ax = g.X(x), ay = g.Y(y), bx = px ? ax + vx : g.X(x + vx), by = px ? ay - vy : g.Y(y + vy);
      const L = Math.hypot(bx - ax, by - ay); if (L < 1) return;
      const ux = (bx - ax) / L, uy = (by - ay) / L, hd = Math.min(10, L * 0.4);
      ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx - ux * hd * 0.7, by - uy * hd * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * hd - uy * hd * 0.5, by - uy * hd + ux * hd * 0.5); ctx.lineTo(bx - ux * hd + uy * hd * 0.5, by - uy * hd - ux * hd * 0.5); ctx.closePath(); ctx.fill();
      if (text) { ctx.font = '600 13px Inter,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(text, bx + 4, by - 2); }
    };
    g.text = (s, x, y, color, { size = 13, align = 'left', base = 'alphabetic', px = false, weight = 500 } = {}) => {
      ctx.fillStyle = color; ctx.font = `${weight} ${size}px Inter,sans-serif`; ctx.textAlign = align; ctx.textBaseline = base;
      ctx.fillText(s, px ? x : g.X(x), px ? y : g.Y(y));
    };
    g.resize();
    let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { g.resize(); g.onresize && g.onresize(); }, 80); });
    return g;
  }

  // Sliders: LH.controls(simEl, [{id,label,min,max,step,value,unit,fmt}], onChange) -> values object
  function controls(sim, defs, onChange) {
    let ctl = sim.querySelector('.ctl'); if (!ctl) { ctl = h('div', { class: 'ctl' }); sim.querySelector('canvas').after(ctl); }
    const vals = {};
    defs.forEach(d => {
      vals[d.id] = d.value;
      const lab = h('label', {}, `<span>${d.label}</span>`);
      const r = h('input', { type: 'range', min: d.min, max: d.max, step: d.step || (d.max - d.min) / 100, value: d.value, 'aria-label': d.label.replace(/<[^>]*>/g, '') });
      const o = h('output'); const fmt = d.fmt || (v => (+v).toFixed(d.dp != null ? d.dp : 2) + (d.unit ? ' ' + d.unit : ''));
      o.textContent = fmt(d.value);
      r.oninput = () => { vals[d.id] = +r.value; o.textContent = fmt(+r.value); onChange && onChange(vals, d.id); touched(sim); };
      lab.append(r, o); if (d.help) lab.append(h('small', {}, d.help)); ctl.append(lab);
      vals['_set_' + d.id] = v => { r.value = v; vals[d.id] = +v; o.textContent = fmt(+v); };
    });
    return vals;
  }
  // A lab with an explanation: LH.lab(simEl, sliders, draw). draw(v, prev) gets the setting before the last change as prev, to be drawn
  // dashed. Each .try in the page has data-set (and data-from): its button sets the sliders and opens what happened, and why.
  function lab(sim, defs, draw) {
    let prev = null, moving = false, last;
    const copy = () => Object.fromEntries(defs.map(d => [d.id, vals[d.id]])), put = o => Object.entries(o).forEach(([k, x]) => vals['_set_' + k](x));
    const vals = controls(sim, defs, v => { if (!moving) { prev = last; moving = true; } draw(v, prev); });
    last = copy();
    sim.addEventListener('change', e => { if (e.target.type === 'range') { moving = false; last = copy(); } });
    $$('.try', sim).forEach(t => {
      const b = t.querySelector('button'), why = t.querySelector('.why');
      b.onclick = () => {
        if (t.dataset.from) put(JSON.parse(t.dataset.from));
        prev = copy(); put(JSON.parse(t.dataset.set)); last = copy(); moving = false; draw(vals, prev, t.dataset.do || 'try');
        $$('.try', sim).forEach(x => x.classList.toggle('on', x === t)); if (why) why.hidden = false; b.textContent = 'Show it again'; touched(sim);
        const r = sim.querySelector('canvas').getBoundingClientRect(); if (r.top < 60) scrollBy({ top: r.top - 70, behavior: 'smooth' });
      };
    });
    draw(vals, null);
    return vals;
  }
  function touched(sim) { const id = sim.id || sim.dataset.id; if (id) award('sim:' + id, 5, 'experiment'); }

  // Animation loop that pauses when the sim is off-screen. step(dt seconds) -> keep going?
  function loop(sim, step) {
    let on = false, vis = true, last = 0, raf = 0;
    const tick = t => { const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; const more = step(dt); if (more === false) { api.stop(); return; } raf = requestAnimationFrame(tick); };
    const api = {
      get running() { return on; },
      start() { if (on) return; on = true; last = 0; if (vis) raf = requestAnimationFrame(tick); api.onstate && api.onstate(true); },
      stop() { on = false; cancelAnimationFrame(raf); api.onstate && api.onstate(false); },
      toggle() { on ? api.stop() : api.start(); },
    };
    new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; if (on) { cancelAnimationFrame(raf); last = 0; if (vis) raf = requestAnimationFrame(tick); } })).observe(sim);
    return api;
  }
  // Drag helper: onDrag(x, y, phase) in math coordinates
  function drag(g, hit, onDrag) {
    let active = false;
    const pos = e => { const r = g.canvas.getBoundingClientRect(); return [g.ix(e.clientX - r.left), g.iy(e.clientY - r.top), (e.clientX - r.left) / g.z, (e.clientY - r.top) / g.z]; };
    g.canvas.addEventListener('pointerdown', e => { const [x, y, px, py] = pos(e); if (hit(x, y, px, py)) { active = true; g.canvas.setPointerCapture(e.pointerId); onDrag(x, y, 'start'); touched(g.canvas.closest('.sim')); e.preventDefault(); } });
    g.canvas.addEventListener('pointermove', e => { if (!active) return; const [x, y] = pos(e); onDrag(x, y, 'move'); });
    const end = () => { if (active) { active = false; onDrag(NaN, NaN, 'end'); } };
    g.canvas.addEventListener('pointerup', end); g.canvas.addEventListener('pointercancel', end);
  }
  // A plot inside part of a canvas: box = [left, top, right, bottom] in pixels from the canvas's edges (right and bottom inwards) or a
  // function of g, view = [x0, x1, y0, y1]. axes() draws both axes with ticks every dx and dy.
  function panel(g, box, view, { dx = 0, dy = 0, xl = '', yl = '', fx = v => +v.toFixed(3), fy = v => +v.toFixed(3) } = {}) {
    const c = g.ctx, B = () => { const b = typeof box === 'function' ? box(g) : box; return [b[0], b[1], g.W - b[2], g.H - b[3]]; };
    const p = { view: view.slice(),
      X: x => { const b = B(); return b[0] + (x - p.view[0]) / (p.view[1] - p.view[0]) * (b[2] - b[0]); },
      Y: y => { const b = B(); return b[3] - (y - p.view[2]) / (p.view[3] - p.view[2]) * (b[3] - b[1]); },
      axes() {
        const [l, t, r, b] = B(), v = p.view; c.lineWidth = 1; c.strokeStyle = g.C.line; c.fillStyle = g.C.mute; c.font = '11px Inter,sans-serif'; c.beginPath();
        if (dx) for (let x = Math.ceil(v[0] / dx - 1e-9) * dx; x <= v[1] + 1e-9; x += dx) { c.moveTo(p.X(x), t); c.lineTo(p.X(x), b); }
        if (dy) for (let y = Math.ceil(v[2] / dy - 1e-9) * dy; y <= v[3] + 1e-9; y += dy) { c.moveTo(l, p.Y(y)); c.lineTo(r, p.Y(y)); }
        c.stroke(); c.strokeStyle = g.C.line2; c.beginPath(); const y0 = v[2] < 0 && v[3] > 0 ? p.Y(0) : b, x0 = v[0] < 0 && v[1] > 0 ? p.X(0) : l; c.moveTo(l, y0); c.lineTo(r, y0); c.moveTo(x0, t); c.lineTo(x0, b); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'top'; if (dx) for (let x = Math.ceil(v[0] / dx - 1e-9) * dx; x <= v[1] + 1e-9; x += dx) c.fillText(fx(Math.abs(x) < 1e-9 ? 0 : x), p.X(x), b + 5);
        c.textAlign = 'right'; c.textBaseline = 'middle'; if (dy) for (let y = Math.ceil(v[2] / dy - 1e-9) * dy; y <= v[3] + 1e-9; y += dy) c.fillText(fy(Math.abs(y) < 1e-9 ? 0 : y), l - 6, p.Y(y));
        c.font = '12px Inter,sans-serif'; if (xl) { c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText(xl, r, b + (dx ? 19 : 6)); } if (yl) { c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(yl, l, t - 5); }
      },
      clip(f) { const [l, t, r, b] = B(); c.save(); c.beginPath(); c.rect(l, t - 1, r - l, b - t + 2); c.clip(); f(); c.restore(); },
      path(pts, color, { w = 2.5, dash = null, fill = null, close = false } = {}) { if (!pts.length) return; p.clip(() => { c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(p.X(x), p.Y(y)) : c.moveTo(p.X(x), p.Y(y))); if (close || fill) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (w) c.stroke(); c.setLineDash([]); }); },
      fn(f, color, o = {}) { const a = o.from ?? p.view[0], b = o.to ?? p.view[1], q = []; for (let i = 0; i <= 240; i++) { const x = a + (b - a) * i / 240, y = f(x); if (isFinite(y)) q.push([x, y]); } p.path(q, color, o); },
      dot(x, y, color, r = 5) { c.fillStyle = color; c.beginPath(); c.arc(p.X(x), p.Y(y), r, 0, 7); c.fill(); },
      ring(x, y, color, r = 6) { c.strokeStyle = color; c.lineWidth = 2; c.beginPath(); c.arc(p.X(x), p.Y(y), r, 0, 7); c.stroke(); },
      bar(x0, x1, y, color, { y0 = 0, a = 1 } = {}) { c.globalAlpha = a; c.fillStyle = color; c.fillRect(p.X(x0), Math.min(p.Y(y), p.Y(y0)), p.X(x1) - p.X(x0), Math.abs(p.Y(y) - p.Y(y0))); c.globalAlpha = 1; },
      text(s, x, y, color, { size = 12, align = 'left', base = 'alphabetic', dx: ox = 0, dy: oy = 0, weight = 500 } = {}) { c.fillStyle = color; c.font = `${weight} ${size}px Inter,sans-serif`; c.textAlign = align; c.textBaseline = base; c.fillText(s, p.X(x) + ox, p.Y(y) + oy); } };
    return p;
  }
  const fmt = (v, dp = 2) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(dp);

  // ---------------------------------------------------------------- references: "(DB 9)", "Maths 15–16", "AI 4, section 5", "next section" become links
  const REF_PTH = { 'Further Mathematics': 'mx', 'Further Maths': 'mx', 'Data Processing': 'dp', 'Physics foundations': 'pf', 'Foundations of Physics': 'pf', DSA: 'da', LLD: 'ld', PL: 'pl', SD: 'sd', DS: 'ds', DB: 'db', Data: 'dp', Electromagnetism: 'em', Waves: 'wo', 'Waves & Optics': 'wo', Relativity: 'sr', Statistics: 'hs', Quantum: 'qm', AI: 'ai', Logic: 'lg', Formal: 'fm' };
  const REF_RE = /\b(Further Mathematics|Further Maths|Data Processing|Physics foundations|Foundations of Physics|Foundations|DSA|LLD|PL|SD|DS|DB|Data|Electromagnetism|Waves|Relativity|Statistics|Quantum|AI|Logic|Formal|Physics|Mechanics|Maths)[ \u00a0](\d{1,2})(?![\d%]|[.,:]\d)((?:(?:[–\/-]|, and | and |, )\d{1,2}(?![\d%]|[.,:]\d|[ \u00a0]*[a-zµμ×=+<>]))*)(?:(,? (?:section|problem) )(\d{1,2}))?|(?<!\b[Tt]his )\b(next|previous|last) (section|module)\b|\bTLA\+ module\b|(?<!critical |-)\b(section) (\d{1,2})\b(?! ?(?:mm|cm|m²))/g;
  const REF_SKIP = 'a,button,code,pre,script,style,textarea,svg,h1,h2,h3,.katex,.sim,.toc,.lbar,.kick,.tag,.opt,.opts,.sect,.toast,.mod,.xpcard';
  function refModule(name, n) {
    if (name === 'Physics' || name === 'Mechanics' || name === 'Maths') return COURSE.find(m => m.pth === 'cm' && m.n === n && (m.kind === 'maths') === (name === 'Maths'));
    const cs = /^(cf|da|ds|db|sd|dp|ld|pl|ai|dr|tla|fm)\d/.test(MOD || ''), pth = name === 'Foundations' ? (cs ? 'cf' : 'pf') : REF_PTH[name];
    return COURSE.find(m => m.pth === pth && m.n === n);
  }
  function linkRefs(root) {
    const parts = $$('section.part[id]'), me = MOD && byId[MOD], L = me ? COURSE.filter(x => x.pth === me.pth) : [], at = L.indexOf(me);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: t => /\d|section|module/.test(t.data) && t.parentElement && !t.parentElement.closest(REF_SKIP) ? 1 : 2 }), nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    for (const t of nodes) {
      const s = t.data; let out = null, k = 0; REF_RE.lastIndex = 0;
      const put = (from, to, href, title) => { out = out || document.createDocumentFragment(); out.append(s.slice(k, from)); const a = document.createElement('a'); a.className = 'ref'; a.href = href; if (title) a.title = title; a.textContent = s.slice(from, to); out.append(a); k = to; };
      const mod = (from, to, m, hash) => { if (m && m !== me && m.ready !== false) put(from, to, `${ROOT}notes/${m.path}${hash || ''}`, `${label(m)} · ${m.t}`); else if (m && hash) put(from, to, hash); };
      for (let r; (r = REF_RE.exec(s));) {
        if ((s.slice(0, r.index).match(/(?<!\\)\$/g) || []).length % 2) continue;      // inside a formula
        const i = r.index;
        if (r[1]) {
          const first = refModule(r[1], +r[2]); if (!first) continue;
          const a = i + r[1].length + 1 + r[2].length, rest = [...(r[3] || '').matchAll(/\d+/g)].map(x => [a + x.index, x[0]]);
          if (rest.some(([, n]) => !refModule(r[1], +n))) { mod(i, a, first); continue; }
          if (r[5]) { const hash = '#' + (r[4].includes('problem') ? 'p' : 's') + r[5]; mod(i, i + r[0].length, first, hash); continue; }
          mod(i, a, first); rest.forEach(([p, n]) => mod(p, p + n.length, refModule(r[1], +n)));
        } else if (r[6]) {
          const d = r[6] === 'next' ? 1 : -1;
          if (r[7] === 'module') { const m = L[at + d]; if (m) mod(i, i + r[0].length, m); }
          else { const p = t.parentElement.closest('section.part[id]'), q = p && parts[parts.indexOf(p) + d]; if (q && q.id !== 'problems') put(i, i + r[0].length, '#' + q.id); }
        } else if (r[8]) { const q = parts[+r[9] - 1]; if (q) put(i, i + r[0].length, '#' + q.id); }
        else mod(i, i + r[0].length, byId.tla1);
      }
      if (out) { out.append(s.slice(k)); t.replaceWith(out); }
    }
  }
  function references() {
    const main = $('main'); if (!main) return;
    linkRefs(main);
    let busy = false;                                   // text added later: answers, quiz explanations
    new MutationObserver(ms => {
      if (busy) return; const el = new Set(); ms.forEach(m => m.addedNodes.forEach(n => { const e = n.nodeType === 1 ? n : n.parentElement; if (e && e.isConnected && !e.closest('.sim,.katex,.toc,svg')) el.add(e); }));
      if (!el.size) return; busy = true; el.forEach(e => e.isConnected && linkRefs(e)); queueMicrotask(() => { busy = false; });
    }).observe(main, { childList: true, subtree: true });
    const go = () => { const h = /^#([sp])(\d+)$/.exec(location.hash); if (!h) return; const e = (h[1] === 's' ? $$('section.part[id]') : $$('.prob'))[h[2] - 1]; if (e) { if (e.classList.contains('folded')) e.querySelector('.ph').click(); e.style.scrollMarginTop = 'calc(var(--bar) + 11px)'; e.scrollIntoView(); } };
    addEventListener('hashchange', go); go(); addEventListener('load', () => setTimeout(go, 400));
  }

  // ---------------------------------------------------------------- KaTeX
  // Inline formulas break after operators, but one piece can still be wider than the column: narrow screens, large text.
  function wideMath() {
    const all = $$('main .katex').filter(k => !k.closest('.katex-display')); all.forEach(k => k.classList.remove('wm'));
    const wide = all.filter(k => { let b = k.parentElement; while (b && getComputedStyle(b).display.startsWith('inline')) b = b.parentElement; if (!b || !b.clientWidth) return false; const c = getComputedStyle(b), w = b.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); return $$('.base', k).some(x => x.offsetWidth > w); });
    wide.forEach(k => k.classList.add('wm'));
  }
  let wT = 0; for (const [n, t] of [['resize', window], ['toggle', document], ['click', document]]) t.addEventListener(n, () => { clearTimeout(wT); wT = setTimeout(wideMath, 180); }, true);      // answers and steps that open bring new formulas
  function typeset(cb) {
    const add = (tag, attrs) => new Promise(ok => { const e = document.createElement(tag); Object.assign(e, attrs); e.onload = ok; e.onerror = ok; document.head.append(e); });
    const CDN = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
    add('link', { rel: 'stylesheet', href: CDN + 'katex.min.css' });
    add('script', { src: CDN + 'katex.min.js' }).then(() => add('script', { src: CDN + 'contrib/auto-render.min.js' })).then(() => {
      if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }, { left: '$', right: '$', display: false }], throwOnError: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'input', 'canvas'] });
      wideMath(); cb && cb();
    });
  }

  window.LH = { stage, controls, lab, panel, loop, drag, fmt, award, toast, COL, COURSE, ROOT, num, textSize, line: { mark, back }, focus };
  // The problem set is one section with one progress bar, no tiers or points
  function mergeSets() {
    const pset = $('.pset'), psec = pset && pset.closest('section.part'); if (!pset) return;
    if (psec) {
      psec.dataset.short = 'Problem set';
      const h2 = psec.querySelector('h2'); if (h2) h2.textContent = 'Problem set';
      const tag = psec.querySelector('.tag'); if (tag) tag.textContent = tag.textContent.replace(/Problem set|Problems/i, 'Basic to advanced');
    }
    pset.before(h('div', { class: 'psum', 'aria-live': 'polite' }));
    const n = $$('.pset .prob').length;
    $$('.meta span').forEach(sp => { if (/problem|boss|question/i.test(sp.textContent)) sp.textContent = n + '-question problem set'; });
  }
  function progress() {
    if (!MOD) return;
    const all = $$('.pset .prob'), done = all.filter(p => p.classList.contains('solved')).length, m = ms(MOD);
    m.quiz = Math.max(m.quiz || 0, Math.round(10 * done / Math.max(1, all.length)));
    // Olympiad problems count when they're right, but completing the module doesn't ask for them
    const need = Math.ceil(0.8 * (all.filter(p => p.dataset.tier !== 'oly').length || all.length));
    if (all.length && done >= need && !m.mastered) { m.mastered = true; m.masteredAt = Date.now(); }
    save();
    const out = $('.psum'); if (!out) return;
    out.innerHTML = `<div class="set1"><b>${done} of ${all.length} answered right</b><span>${Object.keys(HEAD).filter(t => $('#set-' + t)).map(t => `<a href="#set-${t}">${HEAD[t].replace(' problems', '')}</a>`).join('')}</span><i style="--w:${Math.round(100 * done / Math.max(1, all.length))}%"></i></div>` +
      (m.mastered ? 'Module completed ✓' : `${Math.max(0, need - done)} more right ${need - done === 1 ? 'answer completes' : 'answers complete'} the module`) +
      (!m.mastered || m.manual ? `<br><button type="button" class="btn ghost" style="margin:10px 0 0">${m.mastered ? 'Mark as not completed' : 'I know this: mark as completed'}</button>` : '');
    const b = out.querySelector('button');
    if (b) b.onclick = () => { if (m.mastered) { m.mastered = false; m.manual = false; delete m.masteredAt; } else { m.mastered = true; m.manual = true; m.masteredAt = Date.now(); } save(); progress(); };
  }
  // An open problem can go on your list on its own
  function openProblems() {
    $$('.openp').forEach(e => { const id = e.dataset.problem, t = e.dataset.title.replace(/"/g, '&quot;'); e.append(h('button', { type: 'button', class: 'add', 'data-plan': 'p|' + id, 'aria-pressed': 'false' }, '<span class="n">Add to my list</span><span class="y">On my list</span>')); e.lastChild.setAttribute('aria-label', 'Add to to-do list: ' + t); });
  }
  // Favourites, to-do list, history and study time (engine/me.js, shared with the app)
  function mine() {
    const id = decodeURIComponent(location.pathname.split('/notes/')[1] || '').replace(/\.html$/, ''); if (!MOD || !id) return;
    const meta = n => (document.querySelector(`meta[name="${n}"]`) || {}).content || '';
    const e = document.createElement('script'); e.src = ROOT + 'engine/me.js';
    e.onload = () => window.ME && ME.lesson({ id, title: byId[MOD] ? byId[MOD].t : document.title, track: meta('lh-track') || 'physics', area: 'Module · ' + (byId[MOD] ? label(byId[MOD]) : meta('lh-area')),
      more: $$('.openp').map(p => ({ k: 'p', id: p.dataset.problem, t: p.dataset.title, s: 'cs', sub: 'Open problem, ' + (byId[MOD] ? PATHS[byId[MOD].pth].title + ' ' + byId[MOD].n : ''), u: 'notes/' + id + '.html#' + p.id })) });
    document.head.append(e);
    for (const f of ['pages', 'pad']) document.head.append(Object.assign(document.createElement('script'), { src: `${ROOT}engine/${f}.js`, async: false }));      // the notepad; in this order
  }
  function boot() {
    const fonts = h('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap' });
    document.head.append(fonts);
    if (!document.querySelector('meta[name=theme-color]')) { const tc = document.createElement('meta'); tc.name = 'theme-color'; tc.content = document.documentElement.dataset.tone === 'warm' ? '#1c1916' : '#19191b'; document.head.append(tc); }
    try { if (sessionStorage.getItem('lh.focus')) document.body.classList.add('focus'); } catch {}
    // the notepad was open on the last page: reserve its space at once, so that the text is laid out only one time
    try { const p = JSON.parse(sessionStorage.getItem('lh.pad.open')); if (p && p.c && p.W === innerWidth && p.H === innerHeight) { document.body.classList.add(p.c); document.documentElement.style.setProperty(p.k, p.v); } } catch {}
    mergeSets(); chrome(); steps(); problems(); openProblems(); nextBox(); references();
    // formulas change the height of what's above: once they're set, go back to the address asked for, unless you've already moved on
    let moved = false; for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { moved = true; }, { once: true, passive: true });
    const land = () => { const el = !moved && location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) el.scrollIntoView({ behavior: 'instant' }); };
    typeset(() => { land(); if (document.fonts) document.fonts.ready.then(() => requestAnimationFrame(land)); });      // and once more with the formulas' own letters
    progress(); mine();
    if (MOD) { const m = ms(MOD); m.last = Date.now(); save(); }
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
