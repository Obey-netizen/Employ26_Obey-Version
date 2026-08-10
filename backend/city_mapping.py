"""广东 21 个地级市的版本化、确定性文本映射。

这里只做行政层级名称归一，不提供地图边界。原始 ``work_city`` 只有在以地级市
名称（或拼音）开头时才映射；仅有区县名、同时包含多个城市名或无法识别的文本
保持未映射，避免猜测性归类。
"""

from __future__ import annotations

from dataclasses import dataclass
import re
import unicodedata

CITY_MAPPING_VERSION = "gd-prefecture-2026-08-10-v1"


@dataclass(frozen=True)
class GuangdongCity:
    """广东地级市标准条目。code 使用国家统计行政区划六位码。"""

    code: str
    name: str
    pinyin: str


GUANGDONG_CITIES: tuple[GuangdongCity, ...] = (
    GuangdongCity("440100", "广州", "guangzhou"),
    GuangdongCity("440200", "韶关", "shaoguan"),
    GuangdongCity("440300", "深圳", "shenzhen"),
    GuangdongCity("440400", "珠海", "zhuhai"),
    GuangdongCity("440500", "汕头", "shantou"),
    GuangdongCity("440600", "佛山", "foshan"),
    GuangdongCity("440700", "江门", "jiangmen"),
    GuangdongCity("440800", "湛江", "zhanjiang"),
    GuangdongCity("440900", "茂名", "maoming"),
    GuangdongCity("441200", "肇庆", "zhaoqing"),
    GuangdongCity("441300", "惠州", "huizhou"),
    GuangdongCity("441400", "梅州", "meizhou"),
    GuangdongCity("441500", "汕尾", "shanwei"),
    GuangdongCity("441600", "河源", "heyuan"),
    GuangdongCity("441700", "阳江", "yangjiang"),
    GuangdongCity("441800", "清远", "qingyuan"),
    GuangdongCity("441900", "东莞", "dongguan"),
    GuangdongCity("442000", "中山", "zhongshan"),
    GuangdongCity("445100", "潮州", "chaozhou"),
    GuangdongCity("445200", "揭阳", "jieyang"),
    GuangdongCity("445300", "云浮", "yunfu"),
)

_LEADING_PROVINCE = re.compile(r"^(?:中华人民共和国)?(?:广东省?|guangdong(?:province)?)", re.I)
_LEADING_SEPARATORS = re.compile(r"^[\s\-_/·,，.。:：]+")


def _normalized_city_text(raw: str) -> str:
    text = unicodedata.normalize("NFKC", raw).strip().lower()
    text = re.sub(r"\s+", "", text)
    text = _LEADING_PROVINCE.sub("", text)
    return _LEADING_SEPARATORS.sub("", text)


def normalize_guangdong_city(raw: str | None) -> GuangdongCity | None:
    """把原始城市文本映射到广东地级市；不能确定时返回 ``None``。

    采用前缀规则是有意的安全限制。例如 ``深圳-南山区`` 与
    ``广东省深圳市南山区`` 可映射，单独的 ``南山区`` 不会被猜成深圳。
    """

    if raw is None or not str(raw).strip():
        return None
    text = _normalized_city_text(str(raw))
    for city in GUANGDONG_CITIES:
        aliases = (city.name, f"{city.name}市", city.pinyin, f"{city.pinyin}shi")
        if any(text.startswith(alias) for alias in aliases):
            return city
    return None


def city_registry_payload() -> list[dict[str, str]]:
    """返回可序列化的 21 城注册表。"""

    return [
        {"code": city.code, "name": city.name, "display_name": f"{city.name}市"}
        for city in GUANGDONG_CITIES
    ]
