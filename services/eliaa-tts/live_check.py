"""One bounded stream plus cancellation. No reader input or retention."""
import os, json, time, base64, http.client, shutil, subprocess
from contextlib import closing
host='wathiqa-production.up.railway.app'
secret=os.getenv('ELIAA_UPSTREAM_BEARER','')
result={'cf':int(bool(os.getenv('CLOUDFLARE_API_TOKEN'))),'id':int(bool(os.getenv('CLOUDFLARE_ACCOUNT_ID'))),'key':int(bool(secret))}
origin='https://ldsh-dksdl.github.io'
def health(stage):
    with closing(http.client.HTTPSConnection(host,timeout=60)) as c:
        c.request('GET','/health')
        r=c.getresponse()
        result[stage]=r.status
        assert r.status==200
        d=json.load(r)
        peak=d.get('container_peak_mb')
        result[stage]=peak
        assert d['ok'] and peak and 0<peak<512
        return d
def post(c,text,auth=True):
    headers={'Origin':origin,'Content-Type':'application/json'}
    if auth and secret:headers['Authorization']='Bearer '+secret
    c.request('POST','/speech',json.dumps({'text':text},ensure_ascii=False).encode(),headers)
    return c.getresponse()
def measure():
    health('initial')
    with closing(http.client.HTTPSConnection(host,timeout=30)) as c:
        result['direct']=post(c,'',False).status
    if result['direct']==403 and not secret:return
    assert result['direct'] in (400,403)
    sentence='يقرأ الرفيق النص كاملًا. نراقب الذاكرة عند الانتقال بين الفقرات. '
    phrase=sentence*8
    for cancel in (False,True):
        start=time.monotonic()
        frames=[]
        with closing(http.client.HTTPSConnection(host,timeout=100)) as c:
            r=post(c,phrase)
            result['http']=r.status
            assert r.status==200
            meta=json.loads(r.readline())
            total=meta['total']
            assert meta['type']=='meta' and total>=2
            if not cancel:
                with closing(http.client.HTTPSConnection(host,timeout=20)) as other:
                    result['busy']=post(other,'اختبار').status
                    assert result['busy']==503
            for line in r:
                d=json.loads(line)
                if d['type']=='done':
                    assert total==len(frames)==d['total']
                    result.update(n=total,duration=round(d['total_audio_s'],2))
                    break
                assert d['type']=='chunk' and d['index']==len(frames) and d['total']==total
                buf=base64.b64decode(d['audio_b64'],validate=True)
                assert len(buf)==d['bytes'] and len(buf)>100
                frames.append(buf)
                if cancel:
                    r.close()
                    result['cancel']=len(frames)
                    break
                if len(frames)==1:result['first']=round(time.monotonic()-start,2)
            else:raise ValueError('incomplete')
        if not cancel:
            if shutil.which('ffmpeg'):
                subprocess.run(['ffmpeg','-loglevel','error','-i','pipe:0','-f','null','-'],input=b''.join(frames),check=True)
                result['decode']=1
            health('peak')
    time.sleep(6)
    health('final')
try:
    measure()
finally:
    summary=' '.join(f'{k}={v}' for k,v in result.items())
    print(summary)
    if os.getenv('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a') as f:print('summary='+summary,file=f)
