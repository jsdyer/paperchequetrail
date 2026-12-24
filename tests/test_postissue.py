import gzip,json,sys,unittest
from pathlib import Path
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base/'scripts'))
import postissue

class TrayTest(unittest.TestCase):
    def test_reviewed(self):
        data=json.loads(gzip.decompress((base/'data/postissue.json.gz').read_bytes()))
        self.assertEqual(len(postissue.identities(data)),data['index']['row_count'])
        rows=data['groups']['domestic-2025-2026']
        self.assertEqual(sum(r[4] for r in rows),415496)
        self.assertEqual(sum(r[5] for r in rows),237631759535)
        self.assertEqual(sum(r[4] for r in rows if r[1]=='4310000430'),83644)

    def test_reordered_and_duplicate(self):
        catalog=b'<tr><td>4332300000</td><td>GST</td></tr><tr><td>4310000430</td><td>T1</td></tr>'
        header=','.join(v+'-test' for v in reversed(postissue.FIELDS))+'\n'
        line='0,0,0,0,0,0,30.43,1,Domestic-Domestique,5,2027-2028,0000000001,001\n'
        row=postissue.parse((header+line).encode(),catalog,'2028')['groups']['domestic-2027-2028'][0]
        self.assertEqual(row[:6],[5,'0000000001','001',2,1,3043])
        for broken in (header+line+line,header+line[:40]):
            with self.assertRaises(ValueError):
                postissue.parse(broken.encode(),catalog,'2028')
