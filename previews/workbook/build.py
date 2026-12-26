"""Render the tested model as an importable sample workbook."""
import json,sys,re
from pathlib import Path
import xlsxwriter as xl
import openpyxl
from xlsxwriter.utility import xl_col_to_name
model=json.loads(Path(sys.argv[1]).read_text())
path=Path(__file__).with_name("GCDR-registration-sample.xlsx")
book=xl.Workbook(path)
green="#305241"
gold="#FCE1A0"
blue="#185D97"
def style(**opts):
    return book.add_format(dict(font_name="Calibri",font_size=11,font_color="#273B32",valign="vcenter")|opts)
title=style(bg_color=green,font_color="white",bold=True,font_size=17,indent=1)
hint=style(bg_color="#EEF3EA",indent=1,text_wrap=True)
head=style(bg_color=green,font_color="white",bold=True,align="center",text_wrap=True)
alert=style(bg_color=gold,font_color="#653D02",bold=True)
grey=style(bg_color="#F2F3EF",font_color="#656A66")
date="ddd d mmm yy"
time='h:mm AM/PM;"Check";h:mm AM/PM'
formats={}
tables={name:"GCDR"+name.replace(" ","") for name in model if name not in ("Kitchen","Settings")}
def table_formula(value):
    def convert(m):
        sheet,a,b,last=m.groups()
        assert int(last)==4+len(model[sheet]["rows"])
        if a!=b:
            assert a=="A" and ord(b)-64==len(model[sheet]["columns"])
            return tables[sheet]
        return tables[sheet]+"["+model[sheet]["columns"][ord(a)-65]+"]"
    return re.sub(r"'?([A-Za-z ]+)'?!\$([A-Z])\$5:\$([A-Z])\$(\d+)",convert,value)

for name,s in model.items():
    ws=book.add_worksheet(name)
    ws.hide_gridlines(2)
    ws.set_tab_color(green if name=="Kitchen" else "#B58F54" if name in ("Adjustments","Applications") else "#ABC3B0")
    ws.set_landscape()
    ws.fit_to_pages(1,1)
    ws.repeat_rows(0,3)
    ws.freeze_panes(4,1)
    ws.set_zoom(90)
    n=len(s["columns"])
    ws.set_row(0,36)
    ws.merge_range(0,0,0,n-1,"GCDR    /    "+name+"     ·     Sample",title)
    ws.set_row(1,34)
    ws.merge_range(1,0,1,n-1,s["subtitle"],hint)
    ws.set_row(2,6)
    ws.set_row(3,39)
    for j,(label,width) in enumerate(zip(s["columns"],s["widths"])):
        ws.set_column(j,j,width)
        ws.write(3,j,label,head)
    if name in tables:
        columns=[]
        for label,v in zip(s["columns"],s["rows"][0]):
            col={"header":label,"header_format":head}
            if isinstance(v,str) and v.startswith("="):
                col["formula"]=table_formula(v)
            columns.append(col)
        ws.add_table(3,0,3+len(s["rows"]),n-1,{"name":tables[name],"columns":columns,"style":None,"banded_rows":False})
    for col,choices in s["lists"].items():
        ws.data_validation(4,int(col),1048575,int(col),dict(validate="list",source=choices))
    if name=="Adjustments":
        ws.data_validation("C5:F1048576",dict(validate="integer",criteria="between",minimum=-9999,maximum=9999))
    for i,row in enumerate(s["rows"]):
        ws.set_row(i+4,29 if name=="Kitchen" else 23)
        for j in range(n):
            v=row[j] if len(row)>j else None
            label=s["columns"][j]
            editable=j in s["inputs"] and (name!="Settings" or i<2)
            pattern=date if j in s["dates"] else time if label=="Time in" or label=="Time out" else "General"
            if name=="Settings" and j==1:
                pattern={0:date,1:time,2:time}.get(i,"General")
            big=name=="Kitchen" and j==1
            key=(pattern,editable,big,name=="Kitchen")
            if key not in formats:
                formats[key]=style(font_color=blue if editable else green,bold=big,font_size=15 if big else 11,
                    bg_color="#E8F0E7" if big else "#F5F9FD" if editable else "#FFFFFF",bottom=1,bottom_color="#E2E9E2",
                    align="center" if name=="Kitchen" else "left",indent=0 if name=="Kitchen" else 1,num_format=pattern)
            f=formats[key]
            if isinstance(v,str) and v.startswith("="):
                ws.write_formula(i+4,j,table_formula(v),f,s["values"][i][j])
            else:
                ws.write(i+4,j,v,f)
    for address,formula,fmt in {
      "Kitchen":[("C5:C18","=C5>0",alert),("F5:F18","=F5>0",alert),("I5:I18",'=I5<>""',alert)],
      "Applications":[("F5:F1048576",'=AND(F5<>"",F5<>"Complete")',alert)],
      "Day visitors":[("I5:I1048576","=I5>0",alert),("A5:I1048576",'=OR($E5="Cancelled",AND($E5="Declined",$H5=0))',grey)]
    }.get(name,[]):
        ws.conditional_format(address,dict(type="formula",criteria=formula,format=fmt))
    if name not in tables:ws.print_area(0,0,3+len(s["rows"]),n-1)
    ws.set_footer("&LGold Coast Dharma Realm   /   Fictional sample&R&P")
book.close()
wb=openpyxl.load_workbook(path,data_only=True)
assert wb.sheetnames==list(model)
assert [wb["Kitchen"][cell].value for cell in ["B5","C5","F5","I7"]]==[18,4,2,"Confirm arrival"]
assert len(wb["Applications"].data_validations.dataValidation)==2
formulas=openpyxl.load_workbook(path)
assert formulas["Kitchen"]["B5"].value=="=D5+E5"
assert "GCDRAdjustments[Lunch]" in formulas["Kitchen"]["D5"].value
assert "GCDRApplications" in formulas["Guests"]["F5"].value
for name,table in tables.items():
    assert table in formulas[name].tables
    for col,value in zip(formulas[name].tables[table].tableColumns,model[name]["rows"][0]):
        if isinstance(value,str) and value.startswith("="):
            assert col.calculatedColumnFormula is not None
for s in model.values():
    del s["rows"]
    s["values"]=[r for r in s["values"] if r and r[0] is not None]
path.with_name("sample.json").write_text(json.dumps(model,ensure_ascii=False,indent=2))
