// Plant shadow maps: two orthographic depth cascades around the camera from the key light (a sharp
// 100 m one and a wide 500 m one). Soft 3x3 filter; fades out toward the far edge. Visibility 0..1.
uniform highp sampler2D uShM,uShM2;uniform mat4 uLVP,uLVP2;uniform float uShOn;
float shTap(highp sampler2D m,vec3 c,float bias,float sc){
  float e=sc/float(textureSize(m,0).x),s=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=step(c.z-bias,texture(m,c.xy+vec2(i,j)*e).r);
  return s/9.;
}
float vegShadow(vec3 rel,float bias){
  if(uShOn<.5)return 1.;
  vec4 a=uLVP*vec4(rel,1);
  if(max(abs(a.x),abs(a.y))<.95)return shTap(uShM,a.xyz*.5+.5,bias*.6,1.2);
  vec4 b=uLVP2*vec4(rel,1);float edge=max(abs(b.x),abs(b.y));
  if(edge>1.||b.z>1.)return 1.;
  return mix(shTap(uShM2,b.xyz*.5+.5,bias,1.5),1.,smoothstep(.8,1.,edge));
}
