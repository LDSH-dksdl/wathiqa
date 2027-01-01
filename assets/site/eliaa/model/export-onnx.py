import os,sys,torch
from pathlib import Path
from kokoro import KModel
M=Path('/tmp/eliaa-model')
sys.path.insert(0,str(M))
model=KModel(repo_id='hexgrad/Kokoro-82M',config=str(M/'config.json'),model=str(M/'kokoro_sofelia_82M.pth'),disable_complex=True).eval()
voice=torch.load(M/'voices/eliaa.pt',map_location='cpu',weights_only=True)
print('voice',tuple(voice.shape),flush=True)
text='هذه تجربة تحويل النموذج إلى ONNX.'
from sofelia_frontend import text_to_phonemes
from misaki import espeak
phones=text_to_phonemes(text,espeak.EspeakG2P(language='ar'))
ids=[0,*[model.vocab[p] for p in phones if p in model.vocab],0]
input_ids=torch.tensor([ids],dtype=torch.long)
ref=voice[len(phones)-1]
speed=torch.tensor(1.0)
class Wrapper(torch.nn.Module):
 def __init__(self,m):super().__init__();self.m=m
 def forward(self,input_ids,ref_s,speed):return self.m.forward_with_tokens(input_ids,ref_s,speed)[0]
wrapper=Wrapper(model)
print('input',tuple(input_ids.shape),'ref',tuple(ref.shape),'phones',len(phones),flush=True)
try:
 torch.onnx.export(wrapper,(input_ids,ref,speed),'/tmp/eliaa-export-dynamic.onnx',input_names=['input_ids','ref_s','speed'],output_names=['audio'],dynamo=False,opset_version=18,external_data=True,dynamic_axes={'input_ids':{1:'tokens'},'audio':{0:'samples'}})
 print('EXPORT_OK',os.path.getsize('/tmp/eliaa-export-dynamic.onnx'),flush=True)
except Exception as e:
 print('EXPORT_FAIL',type(e).__name__,str(e)[:2500],flush=True);raise
