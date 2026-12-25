"""Rebuilds pk.mjs: python3 update-pk.py. Then run node --test, push, and deploy webinar-register."""
import datetime, ipaddress, pathlib, urllib.request

SOURCE = "https://raw.githubusercontent.com/ipverse/country-ip-blocks/master/country/pk/ipv%d-aggregated.txt"


def nets(version):
    text = urllib.request.urlopen(SOURCE % version, timeout=30).read().decode()
    found = [ipaddress.ip_network(x.strip()) for x in text.splitlines() if x.strip() and not x.startswith("#")]
    assert len(found) > 200, "the list looks too short, so pk.mjs was not changed"
    return " ".join(str(n) for n in ipaddress.collapse_addresses(found))


v4, v6 = nets(4), nets(6)
pathlib.Path(__file__).with_name("pk.mjs").write_text(
    f"// Address ranges registered in Pakistan, {datetime.date.today()}. Built by update-pk.py from the internet registries' records.\n"
    f"export const PK4 = '{v4}'.split(' ');\nexport const PK6 = '{v6}'.split(' ');\n")
