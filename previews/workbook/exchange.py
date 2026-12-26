"""Convert the connected preview to/from a local XLSX. No network services."""
import io,sys,json,zipfile
from datetime import datetime,date,time
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.properties import PageSetupProperties

def export(data):
    wb=Workbook()
    wb.remove(wb.active)
    for name,definition in data['schema'].items():
        tab=wb.create_sheet(name)
        cols=definition['columns']
        rows=data['data'][name]
        last=get_column_letter(len(cols))
        tab.freeze_panes='B5'
        tab.sheet_view.showGridLines=False
        tab.sheet_properties.tabColor="305241"
        tab.sheet_properties.pageSetUpPr=PageSetupProperties(fitToPage=True)
        tab.page_setup.orientation="landscape"
        tab.page_setup.fitToWidth=1
        tab.page_setup.fitToHeight=0
        for i,txt in enumerate([name+'    /    GCDR local preview',definition['help'], 'Kitchen updates after import. Blue cells are editable. Keep IDs intact.'],1):
            tab.merge_cells(f'A{i}:{last}{i}')
            cell=tab.cell(i,1,txt)
            cell.font=Font(name="Calibri",size=16 if i==1 else 11,b=True if i==1 else False,color="FFFFFF" if i==1 else "305241")
            cell.fill=PatternFill("solid",fgColor="305241" if i==1 else "EAF2E9")
            cell.alignment=Alignment(vertical="center",wrap_text=True,indent=1)
            tab.row_dimensions[i].height=34 if i!=3 else 28
        for j,label in enumerate(cols):
            key=get_column_letter(j+1)
            tab.column_dimensions[key].width=max(18,len(label)+4,min(45,max([len(str(r[j])) for r in rows]+[0])+4))
            cell=tab.cell(4,j+1,label)
            cell.font=Font(b=True,color='FFFFFF')
            cell.fill=PatternFill("solid",fgColor="305241")
            options=definition['choices'].get(str(j))
            if options:
                val=DataValidation(type='list',formula1='"'+','.join(x for x in options if x)+'"',allow_blank='' in options,showErrorMessage=True)
                tab.add_data_validation(val)
                val.add(f'{key}5:{key}1048576')
        tab.row_dimensions[4].height=24
        tab.auto_filter.ref=f'A4:{last}{4+len(rows)}'
        for i,row in enumerate(rows,5):
            tab.row_dimensions[i].height=29
            for j,value in enumerate(row):
                cell=tab.cell(i,j+1,value)
                if isinstance(value,str):
                    cell.data_type="s"
                    cell.number_format="@"
                editable=j not in definition['locked']
                cell.font=Font(color="195F99" if editable else "305241",bold=name=="Kitchen" and j==1)
                cell.alignment=Alignment(vertical="center",wrap_text=True)
                if editable:cell.fill=PatternFill('solid',fgColor="F1F7FD")
                if name=='Kitchen' and j in (2,5,8) and value:cell.fill=PatternFill("solid",fgColor="FFE4AC")
    tab=wb.create_sheet('_preview')
    tab.append([data['session'],data['revision'],data['first']])
    tab.sheet_state='hidden'
    wb.save(sys.stdout.buffer)

def parse():
    source=io.BytesIO(sys.stdin.buffer.read())
    with zipfile.ZipFile(source) as z:
        if sum(e.file_size for e in z.infolist())>20000000:raise ValueError("Too large")
    book=load_workbook(source,read_only=True,keep_links=False)
    session,revision,first=next(book['_preview'].values)
    tables={}
    for tab in book:
        if tab.title=='_preview':continue
        rows=[]
        if tab.max_column>64 or tab.max_row>50000:raise ValueError()
        for row in tab.iter_rows(min_row=4):
            values=[]
            for cell in row:
                if cell.data_type in ('f','e'):raise ValueError()
                v=cell.value
                if isinstance(v,datetime):v=v.date().isoformat()
                if isinstance(v,date):v=v.isoformat()
                if isinstance(v,time):v=v.strftime('%H:%M')
                values.append('' if v is None else v)
            if any(x!='' for x in values): rows.append(values)
        tables[tab.title]=rows
    print(json.dumps(dict(session=session,revision=revision,first=first,tables=tables)))
def sample(sheets):
    wb=Workbook()
    wb.remove(wb.active)
    for name,rows in sheets.items():
        tab=wb.create_sheet(name)
        tab.freeze_panes="C2" if len(rows[0])>2 else "A2"
        for i,row in enumerate(rows,1):
            for j,value in enumerate(row,1):
                cell=tab.cell(i,j,value)
                if isinstance(value,str):cell.data_type="s"
                if i==1:
                    cell.fill=PatternFill("solid",fgColor="305241")
                    cell.font=Font(bold=True,color="FFFFFF")
                    tab.column_dimensions[get_column_letter(j)].width=min(46,max(17,max(len(str(r[j-1])) for r in rows)+5))
        tab.auto_filter.ref=tab.dimensions
    wb.save(sys.stdout.buffer)

if sys.argv[1]=='sample': sample(json.load(sys.stdin))
elif sys.argv[1]=='export':export(json.load(sys.stdin))
else:parse()
