import type { Asset, AuthUser, RequestItem } from './types';

const API_BASE='/api/v1';
let accessToken:string|undefined;
let refreshing:Promise<AuthSession>|undefined;
type Envelope<T>={data:T;requestId:string};
type AuthSession={accessToken:string;tokenType:string;expiresIn:string;user:AuthUser};

export class ApiError extends Error { constructor(public code:string,message:string,public status:number,public requestId?:string){super(message)} }

async function request<T>(path:string,options:RequestInit={},retry=true):Promise<T>{
  const headers=new Headers(options.headers); if(options.body&&!headers.has('Content-Type'))headers.set('Content-Type','application/json'); if(accessToken)headers.set('Authorization',`Bearer ${accessToken}`);
  let response:Response;
  try{response=await fetch(`${API_BASE}${path}`,{...options,headers,credentials:'include'})}catch{throw new ApiError('NETWORK_ERROR','Không thể kết nối máy chủ. Kiểm tra dịch vụ rồi thử lại.',0)}
  if(response.status===401&&retry&&path!=='/auth/login'&&path!=='/auth/refresh'){try{await refresh();return request<T>(path,options,false)}catch{accessToken=undefined}}
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new ApiError(payload?.error?.code??'REQUEST_FAILED',payload?.error?.message??'Yêu cầu không thành công.',response.status,payload?.requestId);
  return (payload as Envelope<T>).data;
}
async function refresh(){if(!refreshing)refreshing=request<AuthSession>('/auth/refresh',{method:'POST'},false).then(s=>(accessToken=s.accessToken,s)).finally(()=>{refreshing=undefined});return refreshing}

function mapAsset(row:any):Asset{const validTs=row.validFrom?new Date(row.validFrom).getTime():0;const expTs=row.expiresAt?new Date(row.expiresAt).getTime():0;return{id:row.id,code:row.code,name:row.purpose,type:row.type,status:row.status,algorithm:[row.algorithm,row.keySize].filter(Boolean).join(' ')||'—',usage:row.usage??undefined,purpose:row.purpose,validFrom:row.validFrom?new Intl.DateTimeFormat('vi-VN').format(new Date(row.validFrom)):undefined,validFromTs:validTs,expiresAt:new Intl.DateTimeFormat('vi-VN').format(new Date(row.expiresAt)),expiresAtTs:expTs,daysLeft:Math.max(0,Math.ceil((expTs-Date.now())/86400000)),provider:row.providerReference?'Nhà cung cấp đã liên kết':'Chưa liên kết',providerReference:row.providerReference??undefined,fingerprint:row.publicKeyFingerprint??row.fingerprint??'Chưa có',serialNumber:row.serialNumber??undefined,subjectDn:row.subjectDn??undefined,issuerDn:row.issuerDn??undefined,ownerName:row.ownerName,departmentName:row.departmentName,policyCode:row.policyCode,policyVersionId:row.policyVersionId,version:row.version}}
function mapRequest(row:any):RequestItem{const rawType=row.parameters?.assetType??row.parameters?.asset_type;return{id:row.id,type:row.type,subject:row.reason,status:row.status,submittedAt:new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short'}).format(new Date(row.submittedAt)),emergency:row.emergency,creatorId:row.creatorId,creatorName:row.creatorName,departmentName:row.departmentName,targetAssetCode:row.targetAssetCode,assetType:rawType==='KEY'||rawType==='CERTIFICATE'?rawType:undefined,usage:row.parameters?.usage?String(row.parameters.usage):undefined,version:row.version}}

export const api={
  async login(email:string,password:string){const session=await request<AuthSession>('/auth/login',{method:'POST',body:JSON.stringify({email,password})},false);accessToken=session.accessToken;return session.user},
  async restore(){const session=await refresh();return session.user},
  async logout(){try{await request('/auth/logout',{method:'POST'},false)}finally{accessToken=undefined}},
  async changePassword(currentPassword:string,newPassword:string){try{return await request('/auth/change-password',{method:'POST',body:JSON.stringify({currentPassword,newPassword})},false)}finally{accessToken=undefined}},
  async assets(){return(await request<any[]>('/assets')).map(mapAsset)},
  async requests(){return(await request<any[]>('/requests')).map(mapRequest)},
  async policies(includeInactive = false){return request<Array<{id:string;policyId?:string;code:string;name:string;isActive?:boolean;version:number;configuration:Record<string,unknown>}>>(includeInactive?'/policies?includeInactive=true':'/policies')},
  dashboard(){return request<any>('/dashboard')},
  notifications(){return request<any[]>('/notifications')},
  markAllNotificationsRead(){return request('/notifications/read-all',{method:'PATCH'})},
  testEmail(email:string){return request<{sent:boolean;to:string}>('/notifications/test-email',{method:'POST',body:JSON.stringify({email})})},
  users(){return request<any[]>('/users')},
  userReference(){return request<{departments:Array<{id:string;code:string;name:string}>;roles:Array<{code:string;name:string}>}>('/users/reference-data')},
  createUser(body:unknown){return request('/users',{method:'POST',body:JSON.stringify(body)})},
  createDepartment(body:{code:string;name:string}){return request('/users/departments',{method:'POST',body:JSON.stringify(body)})},
  updateUserStatus(id:string,status:'ACTIVE'|'INACTIVE'|'LOCKED'){return request(`/users/${id}/status`,{method:'PATCH',body:JSON.stringify({status})})},
  updateUserAccess(id:string,body:{roles:string[];approverDepartmentIds:string[]}){return request(`/users/${id}/access`,{method:'PUT',body:JSON.stringify(body)})},
  auditLogs(){return request<any[]>('/audit-logs?limit=100')},
  createRequest(body:unknown){return request('/requests',{method:'POST',body:JSON.stringify(body)})},
  decide(id:string,body:unknown){return request(`/requests/${id}/decision`,{method:'POST',body:JSON.stringify(body)})},
  cancel(id:string){return request(`/requests/${id}/cancel`,{method:'POST'})},
  emergencyRevoke(assetId:string,reason:string){return request(`/assets/${assetId}/revoke`,{method:'POST',body:JSON.stringify({reason})})},
  createPolicy(body:{code:string;name:string;configuration:Record<string,unknown>}){return request('/policies',{method:'POST',body:JSON.stringify(body)})},
  createPolicyVersion(policyId:string,configuration:Record<string,unknown>){return request(`/policies/${policyId}/versions`,{method:'POST',body:JSON.stringify({configuration})})},
  updatePolicyStatus(policyId:string,isActive:boolean){return request(`/policies/${policyId}/status`,{method:'PATCH',body:JSON.stringify({isActive})})},
  subscribeEvents(onEvent:(event:{type?:string;at?:number})=>void):()=>void{
    const controller=new AbortController();
    let retryMs=2000;
    const connect=async()=>{
      while(!controller.signal.aborted){
        try{
          if(!accessToken)await refresh();
          const res=await fetch(`${API_BASE}/events/stream`,{
            headers:accessToken?{Authorization:`Bearer ${accessToken}`}:{},
            credentials:'include',
            signal:controller.signal,
          });
          if(res.status===401){
            await refresh();
            continue;
          }
          if(!res.ok||!res.body)throw new Error(`SSE_HTTP_${res.status}`);
          retryMs=2000;
          const reader=res.body.getReader();
          const decoder=new TextDecoder();
          let buffer='';
          while(!controller.signal.aborted){
            const{done,value}=await reader.read();
            if(done)break;
            buffer+=decoder.decode(value,{stream:true});
            const frames=buffer.split(/\r?\n\r?\n/);
            buffer=frames.pop()??'';
            for(const frame of frames){
              const dataLine=frame.split(/\r?\n/).find((line)=>line.startsWith('data:'));
              if(!dataLine)continue;
              try{onEvent(JSON.parse(dataLine.slice(5).trim()) as {type?:string;at?:number})}catch{}
            }
          }
        }catch{
          if(controller.signal.aborted)break;
        }
        if(controller.signal.aborted)break;
        await new Promise((resolve)=>window.setTimeout(resolve,retryMs));
        retryMs=Math.min(10000,retryMs+2000);
      }
    };
    void connect();
    return ()=>controller.abort();
  },
};
