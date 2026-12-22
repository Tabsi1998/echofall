import {places,visible,machine,target,walls,props,tracks} from './sim'
import {t} from './text/index'
// ghost: falsches Ziel, das MORPHEUS ins Implantat spielt (#59) – erscheint wie eine Maschine, nur auf dem Radar
export function draw(canvas,s,id,yaw,full=false,ghost=null){
 const c=canvas.getContext('2d'),p=s.players[id],w=canvas.width,half=w/2,k=w/(full?98:52)
 c.clearRect(0,0,w,w);c.save();c.translate(half,half)
 c.fillStyle='#06131cef';c.strokeStyle='#829ea7';c.lineWidth=2
 if(!full){c.beginPath();c.arc(0,0,half-3,0,Math.PI*2);c.fill();c.stroke();c.clip();c.rotate(yaw);c.translate(-p.x*k,-p.z*k)}
 else {c.fillRect(-half,-half,w,w);c.translate(-2*k,11*k)}
 function rect(x,z,a,b,color){c.fillStyle=color;c.fillRect((x-a/2)*k,(z-b/2)*k,a*k,b*k)}
 for(let i=-25;i<26;i+=5){rect(0,i,65,.045,'#2e4149');rect(i,0,.045,65,'#2e4149')}
 rect(-16.5,-11,15,90,'#1a2a33');rect(-6.1,-5,5.8,58,'#2c3f48');rect(5.5,-11,17,90,'#14222a')
 for(const x of tracks){rect(x-.75,-11,.12,90,'#6d7f86');rect(x+.75,-11,.12,90,'#6d7f86')}
 for(const [x,z,a,b] of [...walls,...props])rect(x,z,a,b,'#657985')
 function dot(x,z,r,color){c.beginPath();c.arc(x*k,z*k,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
 const [mx,mz]=machine(s);dot(mx,mz,k*3.3,'#fc64412d');dot(mx,mz,6,s.freeze?'#8ffeff':'#ff634e')
 if(ghost&&!full){dot(ghost.x,ghost.z,k*3.3,'#fc64412d');dot(ghost.x,ghost.z,6,'#ff634e')}
 for(const [key,[x,z]] of Object.entries(places) as any){
  const main=key===target(s)
  if(!visible(s,key)||(!main&&!full))continue
  if(key==='cell'&&!s.open)continue
  const color=main?'#ffbf56':'#c3dbe1'
  dot(x,z,main?8:4,color)
  if(full){c.font='bold 17px Arial';c.fillStyle=color;c.textAlign=x>10?'right':'left';c.fillText(t('place.'+key),x*k+(x>10?-11:10),z*k+5)}
 }
 for(const q of Object.values(s.players) as any[])if(q!==p)dot(q.x,q.z,6,'#89e9ff')
 c.translate(p.x*k,p.z*k);c.rotate(-yaw);c.fillStyle='#81ffcf';c.beginPath();c.moveTo(0,-12);c.lineTo(9,8);c.lineTo(0,5);c.lineTo(-9,8);c.fill();c.restore()
}
