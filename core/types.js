/**
 * 《凡骨登仙》核心数据结构（M2 完整 8 境版本，引擎无关，兼容 Node v24 与 Cocos Creator 3.8.8）
 */

                                                              

/** 2..10=二品..十品, 11=散仙, 12=真仙, 13=仙尊, 14=道祖 */
                                                                              

/** 灵材淬炼（8 种增强牌） */
                         
          
                             
                            
                                       
                                      
                                     
                                        
                                    
                // 气运牌：1/5 +20 悟道，1/15 +20 灵石

/** 器韵异象（4 种版本） */
                     
          
                              
                              
                                 
                  // 虚空藏器：+1 法宝槽位

/** 道印（4 种蜡封） */
                  
          
                                   
                                   
                                         
                   // 画符印：弃掉时生成 1 张随机符箓

                         
               
          
              
                
              
           
                
               
                    
               
                 
                 

                             
             
                    
                 
                           
                   
             
                  
                     
                     
 

                                 
                  
               
                     
                 
                   
                  
                    
                   
 

                                 
                        
                           
                       
                                        
                                  
 

                                                                             
                                                                             

/** 声明式法宝效果描述符（确保全部 84 件法宝均由统一计分/状态管线严格执行） */
                          
                                                                
                                                                                            
                                                                                           
                                                                                                                                                               
                                                                                                         
                                                                        
                                                                                                                                        
                                                                                   
                                                                                               
                                                                                                                                     
                                                                                                
                                                                                                                                                                                                                                                                                                                                   
                                                                     
                                                                      
                                                                                              
                                                                                                                         
                                                                                                                                                                                                                                                              
                          
                             
                                    
                                        
                                    

                              
             
               
                         
                     
               
                      
                
                
                      
                         
                           
 

                                                       

                           
                    
               
                
                      
 

                                   
                     
                
                   
                                
                     
                                 
                    
                                             
                           
                                         
                   
 

                                                                 

                                
             
                       
               
               
                      
                     
                     
                         
                      
 

/** 洞天秘传（16 个，8 条 2 阶升级链） */
                             
             
               
              
                    
               
                      
 

/** 秘境卡包（5 类开包多选一） */
                                                                                               

                                 
             
                        
               
               
                  
                
                      
 

                                
              
                                                  
                 
                    
                    
                           
                   
                    
 

                                   
                 
                   
                         
                           
 

                              
             
               
                      
 

                                     
             
               
                  
                          
                                     
                      
 

                          
             
               
                      
                      
                      
                         
                         
                             
                            
                              
                                
                           
                         
                              
                                 
                              
                           
                          
                             
 

                           
              
                                  
                
                    
                    
                           
                   
                
                
 

                                   
              
                 
                
                  
 

                             
             
               
                      
 

                      
                  
                 
                  
          
             
             

                             
       
                       
                    
                       
                  
                 
                        
                    
                    
                    
                    
                
                   
                     
                 
                       
                      
                    
                      
 

                                 
                   
                         
                        
                       
                  
                    
                    
                     
                      
                             
                       
                       
 

                                  
                    
               
                 
                    
                                
                      
                   
                           
                        
 

                              
                  
                    
                    
                           
                      
                                            
               
                        
                        
                      
                        
                       
                     
                        
    
                             
 

                           
               
                   
                 
                    
                       
                           
                                               
               
                        
                  
                       
                      
                              
                    
                       
                    
                       
                      
                           
                             
                                                         
                                                     
                                                   
                                                    
                     
                      
                     
                         
                     
                            
                                
                        
                      
                     
                                          
                                              
                                   
                              
                                              
                                          
                               
                                
                        
                               
                           
                                   
                                       
                     
                              
                                
                                    
                          
                                  
                     
                      
                          
                 
                        
                       
                     
                           
                  
    
 

export const RANK_META                                                                                          = {
  2: { short: "二", title: "二品凡骨", baseQi: 2, isImmortal: false },
  3: { short: "三", title: "三品灵脉", baseQi: 3, isImmortal: false },
  4: { short: "四", title: "四品气海", baseQi: 4, isImmortal: false },
  5: { short: "五", title: "五品聚元", baseQi: 5, isImmortal: false },
  6: { short: "六", title: "六品筑道", baseQi: 6, isImmortal: false },
  7: { short: "七", title: "七品灵丹", baseQi: 7, isImmortal: false },
  8: { short: "八", title: "八品凝婴", baseQi: 8, isImmortal: false },
  9: { short: "九", title: "九品通玄", baseQi: 9, isImmortal: false },
  10: { short: "十", title: "十品圆满", baseQi: 10, isImmortal: false },
  11: { short: "散", title: "散仙", baseQi: 10, isImmortal: true },
  12: { short: "真", title: "真仙", baseQi: 10, isImmortal: true },
  13: { short: "尊", title: "仙尊", baseQi: 10, isImmortal: true },
  14: { short: "祖", title: "道祖", baseQi: 11, isImmortal: false }
};

export const SUIT_META                                                                                              = {
  water: { name: "玄水", short: "水", color: "#38BDF8", generates: "wood" },
  wood: { name: "青木", short: "木", color: "#34D399", generates: "fire" },
  fire: { name: "赤火", short: "火", color: "#F87171", generates: "metal" },
  metal: { name: "庚金", short: "金", color: "#FBBF24", generates: "water" }
};

export const REALM_NAMES                         = {
  1: "炼气期",
  2: "筑基期",
  3: "金丹期",
  4: "元婴期",
  5: "化神期",
  6: "炼虚期",
  7: "合体期",
  8: "渡劫飞升"
};

export const ANTE_BASE_SCORES                         = {
  1: 300,
  2: 850,
  3: 2400,
  4: 7000,
  5: 18000,
  6: 45000,
  7: 110000,
  8: 260000
};
