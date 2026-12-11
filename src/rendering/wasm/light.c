typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;

#define R 48
#define RA (R * R)
#define H 528
#define VOL (RA * H)
#define IDS 4096
#define STAGE (16 * 16 * H)

static u32 region[VOL];
static u8 sky[VOL];
static u8 blk[VOL];
static int queue[VOL];
static u8 opaque[IDS], filter[IDS], emit[IDS], emitter[IDS];
static u32 stage[STAGE];
static short colLo[RA], colTop[RA], colHi[RA];
static u8 colLevel[RA];
static int emitters[VOL / 8];
static int cfg[16];
static int regionDirty = H, blkDirty = H;

#define BID(v) (((v) & 0xff) | (((v) >> 8) & 0xf00))

u32 *region_ptr(void) { return region; }
u8 *sky_ptr(void) { return sky; }
u8 *blk_ptr(void) { return blk; }
int *queue_ptr(void) { return queue; }
u8 *opaque_ptr(void) { return opaque; }
u8 *filter_ptr(void) { return filter; }
u8 *emit_ptr(void) { return emit; }
u8 *emitter_ptr(void) { return emitter; }
u32 *stage_ptr(void) { return stage; }
int *cfg_ptr(void) { return cfg; }

static int emit_of(u32 v) {
  int id = BID(v);
  if (id == cfg[0]) { int m = (v >> 8) & 7; if (m > 4) m = 4; return cfg[4 + m]; }
  if (id == cfg[1] || id == cfg[2]) return ((v >> 8) & cfg[3]) ? emit[id] : 0;
  return emit[id];
}

static int newTop = 0, maxY = 0;

void region_begin(int top) {
  newTop = top; maxY = 0;
}

void region_chunk(int slot, int top, int wide, int clearTo) {
  int ox = (slot % 3) * 16, oz = (slot / 3) * 16;
  const u16 *s16 = (const u16 *)stage;
  for (int y = 0; y < clearTo; y++) {
    for (int z = 0; z < 16; z++) {
      u32 *dst = region + (y * R + oz + z) * R + ox;
      if (y >= top) { for (int x = 0; x < 16; x++) dst[x] = 0; continue; }
      int co = (y * 16 + z) * 16;
      u32 any = 0;
      if (wide) for (int x = 0; x < 16; x++) { u32 v = stage[co + x]; dst[x] = v; any |= v; }
      else for (int x = 0; x < 16; x++) { u32 v = s16[co + x]; dst[x] = v; any |= v; }
      if (any != 0 && y > maxY) maxY = y;
    }
  }
}

int region_end(void) {
  regionDirty = newTop;
  int m = maxY + 1;
  return m < H - 1 ? m : H - 1;
}

int region_dirty(void) { return regionDirty; }

static void spread(u8 *arr, int qt) {
  int qh = 0;
  while (qh < qt) {
    int i = queue[qh++];
    int L = arr[i];
    if (L <= 1) continue;
    int y = i / RA, rem = i - y * RA, z = rem / R, x = rem - z * R;
    for (int k = 0; k < 6; k++) {
      int n;
      if (k == 0) { if (x <= 0) continue; n = i - 1; }
      else if (k == 1) { if (x >= R - 1) continue; n = i + 1; }
      else if (k == 2) { if (z <= 0) continue; n = i - R; }
      else if (k == 3) { if (z >= R - 1) continue; n = i + R; }
      else if (k == 4) { if (y <= 0) continue; n = i - RA; }
      else { if (y >= H - 1) continue; n = i + RA; }
      int id = BID(region[n]);
      if (opaque[id]) continue;
      int f = filter[id];
      int nl = L - (f > 1 ? f : 1);
      if (nl > arr[n]) { arr[n] = (u8)nl; if (qt < VOL) queue[qt++] = n; }
    }
  }
}

static void sort_ints(int *a, int n) {
  for (int gap = n / 2; gap > 0; gap /= 2)
    for (int i = gap; i < n; i++) { int t = a[i], j = i; while (j >= gap && a[j - gap] > t) { a[j] = a[j - gap]; j -= gap; } a[j] = t; }
}

static int skyFrom = H;

int dims(void) { return R * 65536 + H; }

void compute_light(int my) {
  int from = my + 1;
  for (int i = from * RA; i < skyFrom * RA; i++) sky[i] = 15;
  skyFrom = from;
  int bt = my + 17; if (bt > H) bt = H;
  int blkTop = bt * RA; if (blkTop > VOL) blkTop = VOL;
  int clr = blkTop > blkDirty ? blkTop : blkDirty;
  for (int i = 0; i < clr; i++) blk[i] = 0;
  blkDirty = blkTop;
  int ne = 0;
  for (int c = 0; c < RA; c++) { colLevel[c] = 15; colTop[c] = 0; colLo[c] = 0; }
  for (int y = my; y >= 0; y--) {
    const u32 *row = region + y * RA;
    u8 *srow = sky + y * RA;
    for (int c = 0; c < RA; c++) {
      u32 v = row[c];
      int lv = colLevel[c];
      if (v == 0) { srow[c] = (u8)lv; continue; }
      int id = BID(v);
      if (lv > 0) {
        int f = filter[id];
        if (f >= 15) lv = 0; else if (f > 0) { lv -= f; if (lv < 0) lv = 0; }
        colLevel[c] = (u8)lv;
      }
      srow[c] = (u8)lv;
      if (lv < 15 && colTop[c] == 0) colTop[c] = (short)(y + 1);
      if (lv <= 1 && colLo[c] == 0) colLo[c] = (short)(y + 1);
      if (emitter[id] && ne < VOL / 8) emitters[ne++] = y * RA + c;
    }
  }
  int yA = H, yB = -1;
  for (int z = 0; z < R; z++) for (int x = 0; x < R; x++) {
    int c = z * R + x;
    int hi = colTop[c];
    if (x > 0 && colTop[c - 1] > hi) hi = colTop[c - 1];
    if (x < R - 1 && colTop[c + 1] > hi) hi = colTop[c + 1];
    if (z > 0 && colTop[c - R] > hi) hi = colTop[c - R];
    if (z < R - 1 && colTop[c + R] > hi) hi = colTop[c + R];
    colHi[c] = (short)(my < hi ? my : hi);
    if (colLo[c] < yA) yA = colLo[c];
    if (colHi[c] > yB) yB = colHi[c];
  }
  int qt = 0;
  for (int y = yA; y <= yB; y++) for (int z = 0; z < R; z++) for (int x = 0; x < R; x++) {
    int c = z * R + x;
    if (y < colLo[c] || y > colHi[c]) continue;
    int i = y * RA + c;
    int L = sky[i];
    if (L <= 1) continue;
    int need = L - 1;
    if ((x > 0 && sky[i - 1] < need && !opaque[BID(region[i - 1])]) || (x < R - 1 && sky[i + 1] < need && !opaque[BID(region[i + 1])])
      || (z > 0 && sky[i - R] < need && !opaque[BID(region[i - R])]) || (z < R - 1 && sky[i + R] < need && !opaque[BID(region[i + R])])
      || (y > 0 && sky[i - RA] < need && !opaque[BID(region[i - RA])])) queue[qt++] = i;
  }
  spread(sky, qt);
  qt = 0;
  sort_ints(emitters, ne);
  for (int k = 0; k < ne; k++) {
    int i = emitters[k];
    int e = emit_of(region[i]);
    if (e) { blk[i] = (u8)e; queue[qt++] = i; }
  }
  spread(blk, qt);
}

static u8 faces[16 * 16 * H];
static u8 flags[IDS];

u8 *faces_ptr(void) { return faces; }
u8 *flags_ptr(void) { return flags; }

static inline int shows(u32 nv, int id, int cull) {
  int nid = BID(nv);
  if (opaque[nid]) return 0;
  if (nid == id && cull) return 0;
  return 1;
}

void face_masks(int top) {
  for (int y = 0; y < top; y++) for (int z = 0; z < 16; z++) {
    const u32 *row = region + (y * R + z + 16) * R + 16;
    u8 *out = faces + (y * 16 + z) * 16;
    for (int x = 0; x < 16; x++) {
      u32 v = row[x];
      if (v == 0) { out[x] = 0; continue; }
      int id = BID(v), fl = flags[id], m = (fl & 4) ? 64 : 0;
      if (fl & 1) {
        int cull = fl & 2;
        if (shows(row[x + 1], id, cull)) m |= 1;
        if (shows(row[x - 1], id, cull)) m |= 2;
        if (y + 1 >= H || shows(row[x + RA], id, cull)) m |= 4;
        if (y > 0 && shows(row[x - RA], id, cull)) m |= 8;
        if (shows(row[x + R], id, cull)) m |= 16;
        if (shows(row[x - R], id, cull)) m |= 32;
      }
      out[x] = (u8)m;
    }
  }
}

static int list[16 * 16 * H];

int *list_ptr(void) { return list; }

int face_list(int d, int y0, int y1) {
  static const int FST[3] = {1, 256, 16};
  int axis = d >> 1 == 0 ? 0 : d >> 1 == 1 ? 1 : 2;
  int ua = axis == 0 ? 2 : 0, va = axis == 1 ? 2 : 1;
  int s0 = axis == 1 ? y0 : 0, s1 = axis == 1 ? y1 : 16, v0 = va == 1 ? y0 : 0, v1 = va == 1 ? y1 : 16;
  int fA = FST[axis], fU = FST[ua], fV = FST[va], bit = 1 << d, n = 0;
  for (int sl = s0; sl < s1; sl++) for (int v = v0; v < v1; v++) {
    const u8 *p = faces + sl * fA + v * fV;
    for (int u = 0; u < 16; u++) if (p[u * fU] & bit) list[n++] = (sl << 16) | (v * 16 + u);
  }
  return n;
}

int special_list(int y0, int y1) {
  int n = 0, end = y1 * 256;
  for (int i = y0 * 256; i < end; i++) if (faces[i] & 64) list[n++] = i;
  return n;
}
