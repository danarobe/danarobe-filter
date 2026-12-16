# 다나로브 상품 필터용 자료 만들기 → data.json, report.json
# 쇼핑몰에 공개된 화면만 읽음(분류 목록, 상품 목록, 상품 상세의 옵션). 관리자 권한·비밀 값 없음.
# 쓰는 법: python3 build.py   (같은 폴더에 data.json, report.json을 씀)
import concurrent.futures as cf
import datetime, json, os, re, sys, time, urllib.request

SITE = "https://danarobe.com"
HERE = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"}

# 색상 계열: 옵션 값에 아래 낱말이 들어 있으면 그 계열. 한 값이 여러 계열에 들 수 있음(아이보리+레드)
# ponytail: 낱말 규칙. report.json의 unmapped에 새 색 이름이 보이면 여기 낱말만 추가. 틀리는 게 많아지면 상품별 지정표로 바꿀 것
COLORS = [
    ("블랙", "#151515", ["블랙", "검정", "먹색", "흑청", "black"]),
    ("아이보리", "#f6f1e7", ["아이보리", "화이트", "크림", "밀크", "백멜란지"]),
    ("베이지", "#d9c4a5", ["베이지", "오트", "카멜", "샌드"]),
    ("브라운", "#7b5437", ["브라운", "모카", "코코"]),
    ("그레이", "#9c9c9c", ["그레이", "차콜", "멜란지", "메란지"]),
    ("네이비", "#1f2b47", ["네이비"]),
    ("블루", "#9cc0e2", ["소라", "블루", "진청", "연청", "중청", "코발트", "스카이"]),
    ("핑크", "#f3bccb", ["핑크", "살구", "피치", "로즈"]),
    ("레드", "#a82a33", ["레드", "와인", "버건디"]),
    ("옐로우", "#efd56d", ["옐로우", "머스타드", "겨자", "버터"]),
    ("그린", "#84a071", ["민트", "카키", "그린", "올리브", "라임", "메론", "청록"]),
    ("퍼플", "#9c82c2", ["퍼플", "보라"]),
    ("실버·골드", "linear-gradient(135deg,#d9d9d9 50%,#d8b85a 50%)", ["실버", "골드"]),
]
# 색이 아닌 옵션 값(사이즈·기장·구성)은 안 잡혀도 보고하지 않음
NOT_COLOR = re.compile(r"사이즈|기장|버전|넥|니트|스커트|가디건|오리지널|핏|^\d|^(XL|S|M|L)\b|^[숏롱]", re.I)


def colors(s):
    return [i for i, c in enumerate(COLORS) if any(w in s for w in c[2])]


assert colors("아이보리+레드") == [1, 8] and colors("딥 차콜") == [4] and colors("콤비") == []
assert colors("스완 플리츠 니트 원피스 (black)") == [0] and colors("푸들 퍼 가디건") == []
assert NOT_COLOR.search("S (55~77)") and NOT_COLOR.search("240") and not NOT_COLOR.search("피스타치오")


def get(url):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read().decode("utf-8", "ignore")
        except Exception as e:
            err = e
            time.sleep(2 + 2 * i)
    raise err


def options(no):
    """상품 상세 화면의 옵션 → [(옵션 값들, 품절 여부)]"""
    h = get(f"{SITE}/product/detail.html?product_no={no}")
    m = re.search(r"option_stock_data\s*=\s*'(.*?)';", h, re.S)
    out = []
    if m:
        for v in json.loads(m.group(1).replace('\\"', '"').replace("\\\\", "\\")).values():
            if not isinstance(v, dict) or v.get("is_display") != "T":
                continue
            sold = v.get("is_selling") != "T" or v.get("is_auto_soldout") == "T" or (v.get("use_soldout") == "T" and (v.get("stock_number") or 0) <= 0)
            out.append((v.get("option_value_orginal") or [v.get("option_value") or ""], sold))
    return out


def main():
    cats_meta = json.loads(get(f"{SITE}/exec/front/Product/SubCategory"))
    prods, cats = {}, {}
    for c in cats_meta:
        cno, page, order = int(c["cate_no"]), 1, []
        while True:
            d = json.loads(get(f"{SITE}/exec/front/Product/ApiProductNormal?cate_no={cno}&supplier_code=S0000000&count=100&bInitMore=F&page={page}"))["rtn_data"]
            for it in d.get("data") or []:
                no = int(it["product_no"])
                order.append(no)
                if no not in prods:
                    prods[no] = {
                        "n": no, "t": it["product_name_striptag"].strip(), "o": int(it["product_price"]),
                        "p": int(it.get("origin_prd_price_sale") or it["product_price"]),
                        "d": re.sub(r"<[^>]+>", "", it.get("summary_desc") or "").strip(),
                        "x": int(bool(it.get("soldout_icon"))), "r": int(it.get("review_count") or 0),
                        "m": it["image_medium"], "s": it.get("image_small") or "",
                    }
            if d.get("end") or not d.get("data"):
                break
            page += 1
        if order:
            cats[str(cno)] = order
        print(f"분류 {cno} {c['name'].strip()}: {len(order)}", file=sys.stderr)

    unmapped, fails = {}, []

    def fill(p):
        try:
            opts = options(p["n"])
        except Exception as e:
            fails.append(p["n"])
            opts = []
        instock, every = set(), set()
        for vals, sold in opts:
            for v in vals:
                c = colors(v)
                every.update(c)
                if not sold:
                    instock.update(c)
                if not c and not NOT_COLOR.search(v.strip()):
                    unmapped[v] = unmapped.get(v, 0) + 1
        # 필터에 걸리는 색 = 지금 살 수 있는 색. 전부 품절이면 품절 표시와 함께 모든 색에 걸리게 둠
        # 옵션에 색 이름이 없는 단색 상품은 상품명에 적힌 색으로 대신함: "(black)", "흑청 데님", "모카 퍼 블로퍼"
        p["c"] = sorted(instock or every) or colors(p["t"].lower())

    with cf.ThreadPoolExecutor(4) as ex:
        list(ex.map(fill, prods.values()))

    plist = list(prods.values())
    index = {p["n"]: i for i, p in enumerate(plist)}
    data = {
        "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "colors": [[c[0], c[1]] for c in COLORS],
        "cats": {k: [index[n] for n in v] for k, v in cats.items()},
        "products": plist,
    }

    # 안전장치: 자료가 눈에 띄게 줄었거나 옵션을 많이 못 읽었으면 올리지 않음(어제 자료 유지 → 3일 지나면 버튼이 숨겨짐)
    old = 0
    try:
        old = len(json.load(open(os.path.join(HERE, "data.json"), encoding="utf-8"))["products"])
    except Exception:
        pass
    if len(plist) < max(50, old * 0.6) or len(fails) > len(plist) * 0.1:
        sys.exit(f"중단: 상품 {len(plist)}개(어제 {old}개), 옵션 읽기 실패 {len(fails)}개")

    json.dump(data, open(os.path.join(HERE, "data.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    report = {
        "built": data["built"], "products": len(plist), "categories": len(cats),
        "no_color": sum(1 for p in plist if not p["c"]), "option_fail": fails,
        "unmapped": dict(sorted(unmapped.items(), key=lambda kv: -kv[1])),
    }
    json.dump(report, open(os.path.join(HERE, "report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
